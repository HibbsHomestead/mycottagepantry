import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, PageSizes, rgb, type PDFFont } from "pdf-lib";
import {
  reportDisclaimer,
  reportLimit,
  type OvenReport,
} from "../../src/lib/oven-reports";

const ink = rgb(0.12, 0.12, 0.12);
const rule = rgb(0.64, 0.64, 0.64);
const fonts = () =>
  Promise.all(
    ["noto-sans.ttf", "noto-sans-bold.ttf"].map((file) =>
      readFile(resolve("public/label-fonts", file)),
    ),
  );

export async function renderOvenReport(
  report: OvenReport,
  paper: "letter" | "a4",
  now: Date,
  logo?: Uint8Array,
) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(report.title);
  pdf.setCreationDate(now);
  pdf.registerFontkit(fontkit);
  const [regularBytes, strongBytes] = await fonts();
  const regular = await pdf.embedFont(regularBytes, { subset: true });
  const strong = await pdf.embedFont(strongBytes, { subset: true });
  const mark = logo ? await pdf.embedPng(logo) : undefined;
  const size = paper === "a4" ? PageSizes.A4 : PageSizes.Letter;
  const margin = 40;
  const width = size[0] - margin * 2;
  const when = new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: report.timezone,
  }).format(now);
  let page = pdf.addPage(size);
  let y = size[1] - margin;
  const normalize = (value: string) =>
    value.replace(/[\u0000-\u001f\u007f]/g, " ").slice(0, 280);
  const wrap = (value: string, font: PDFFont, points: number, max: number) => {
    const lines: string[] = [];
    let line = "";
    for (const word of normalize(value).split(/\s+/)) {
      const joined = line ? line + " " + word : word;
      if (font.widthOfTextAtSize(joined, points) <= max) {
        line = joined;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const character of word) {
        if (line && font.widthOfTextAtSize(line + character, points) > max) {
          lines.push(line);
          line = "";
        }
        line += character;
      }
    }
    return [...lines, line];
  };
  const draw = (
    text: string,
    x: number,
    top: number,
    font = regular,
    fontSize = 10,
  ) => page.drawText(text, { x, y: top, font, size: fontSize, color: ink });
  const pageHeader = () => {
    y = size[1] - margin;
    if (mark) {
      const image = mark.scaleToFit(66, 37);
      page.drawImage(mark, {
        x: size[0] - margin - image.width,
        y: y - 34,
        ...image,
      });
    }
    for (const line of wrap(report.oven, strong, 11, width - (mark ? 76 : 0))) {
      draw(line, margin, y, strong, 11);
      y -= 15;
    }
    for (const line of wrap(
      report.title,
      strong,
      19,
      width - (mark ? 76 : 0),
    )) {
      draw(line, margin, y - 5, strong, 19);
      y -= 24;
    }
    y -= 7;
    draw(report.range, margin, y);
    y -= 14;
    draw("Generated " + when + " · " + report.timezone, margin, y);
    if (report.demo) {
      y -= 14;
      draw("Demonstration data", margin, y, strong);
    }
    y -= 27;
  };
  function nextPage() {
    if (pdf.getPageCount() >= 36) throw new Error(reportLimit);
    page = pdf.addPage(size);
    pageHeader();
  }
  pageHeader();
  for (const section of report.sections) {
    const columnWidth = width / section.columns.length;
    const cells = (row: string[], font: PDFFont) =>
      row.map((value) => wrap(value, font, 9, columnWidth - 12));
    const rowHeight = (row: string[][]) =>
      Math.max(...row.map((lines) => lines.length), 1) * 12 + 10;
    const drawRow = (row: string[][], font: PDFFont) => {
      row.forEach((lines, index) =>
        lines.forEach((line, n) =>
          draw(
            line,
            margin + index * columnWidth + 5,
            y - 13 - n * 12,
            font,
            9,
          ),
        ),
      );
      y -= rowHeight(row);
      page.drawLine({
        start: { x: margin, y },
        end: { x: margin + width, y },
        color: rule,
        thickness: 0.4,
      });
    };
    const heading = (continued: boolean) => {
      for (const line of wrap(
        section.title + (continued ? " (continued)" : ""),
        strong,
        11,
        width,
      )) {
        draw(line, margin, y, strong, 11);
        y -= 15;
      }
      drawRow(cells(section.columns, strong), strong);
    };
    if (y < 150) nextPage();
    heading(false);
    if (!section.rows.length) {
      draw("No records match these filters.", margin + 5, y - 15);
      y -= 30;
    }
    for (const row of section.rows) {
      const lines = cells(row, regular);
      if (y - rowHeight(lines) < 70) {
        nextPage();
        heading(true);
      }
      drawRow(lines, regular);
    }
    y -= 20;
  }
  const pages = pdf.getPages();
  pages.forEach((sheet, index) => {
    sheet.drawText(index + 1 + " / " + pages.length, {
      x: size[0] - margin - 45,
      y: 30,
      font: regular,
      size: 9,
      color: ink,
    });
    if (report.money)
      sheet.drawText(reportDisclaimer, {
        x: margin,
        y: 30,
        font: regular,
        size: 9,
        color: ink,
      });
  });
  return pdf.save();
}
