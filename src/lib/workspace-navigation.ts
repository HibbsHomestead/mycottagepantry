export const eventCalendarViews = ['Month', 'Week', 'Day', 'List'] as const

/** Canonical hash routes retain compatibility with previously shared workspace links. */
export const sectionTabs: Record<string, string[]> = {
  Dashboard: [],
  'Baking Converter': [],
  Events: [...eventCalendarViews, 'Booth Layouts'],
  Handmade: [
    'Overview',
    'Materials & Supplies',
    'Products & Bills of Materials',
    'Production',
    'Finished Inventory',
    'Categories',
  ],
  Resale: ['Overview', 'Items & Stock', 'Receiving', 'Categories'],
  Products: [
    'All Products',
    'Food',
    'Handmade',
    'Resale',
    'Baskets',
    'Categories',
  ],
  Inventory: [
    'Overview',
    'Ingredients',
    'Craft Materials',
    'Packaging',
    'Supplies',
    'Finished Goods',
    'Movements',
    'Counts',
  ],
  Production: [
    'Overview',
    'Recipes & Designs',
    'Production Runs',
    'Grocery & Prep',
    'Waste & Adjustments',
  ],
  Sales: ['Sales', 'Consignment'],
  Purchasing: ['Purchases & Receipts', 'Suppliers', 'Purchase Orders'],
  Labels: [
    'Labels',
    'Assortments',
    'Brand Kit',
    'Graphics Library',
    'Print & Export',
    'Label Settings',
  ],
  Finance: [
    'Overview',
    'Register',
    'Accounts',
    'Bills',
    'Invoices',
    'Mileage',
    'Reports',
    'Settings / Categories',
    'Advanced',
    'Advanced reports',
  ],
  Settings: [
    'Business Profile',
    'Billing & Subscription',
    'Appearance',
    'Taxes',
    'Integrations',
    'Units & Costing Defaults',
    'Inventory Rules',
    'Data Import & Export',
    'Team & Roles',
    'Backup / Data Management',
  ],
}
export type Destination = {
  section: string
  tab: string
  page: string
  sub: string
  filter: string
}
export function destination(name: string, section?: string): Destination {
  if (name === 'Production' && section === 'Label Studio')
    return destination('Labels', 'Labels')
  let main = name,
    tab = section || ''
  if (name === 'Products & Pricing') main = 'Products'
  if (main === 'Products' && tab === 'Kits') tab = 'Baskets'
  if (name === 'Pantry') {
    if (section === 'Vendors' || section === 'Purchase orders') {
      main = 'Purchasing'
      tab = section === 'Vendors' ? 'Suppliers' : 'Purchase Orders'
    } else {
      main = 'Inventory'
      tab =
        section === 'Inventory ledger'
          ? 'Movements'
          : section === 'All items' || section === 'Receiving'
            ? 'Overview'
            : section === 'Craft materials'
              ? 'Craft Materials'
              : section || 'Overview'
    }
  }
  if (name === 'Recipes') {
    main = 'Production'
    tab = 'Recipes & Designs'
  }
  if (name === 'Reports') {
    main = 'Finance'
    tab = 'Reports'
  }
  if (name === 'Finances') {
    if (section === 'Sales' || section === 'Consignment') {
      main = 'Sales'
      tab = section
    } else if (section === 'Receipt inbox') {
      main = 'Purchasing'
      tab = 'Purchases & Receipts'
    } else if (section === 'Integrations') {
      main = 'Settings'
      tab = 'Integrations'
    } else {
      main = 'Finance'
      tab = section
        ? section.replace(/\b\w/g, (c) => c.toUpperCase())
        : 'Overview'
    }
  }
  if (main === 'Finance') {
    const legacy: Record<string, string> = {
      'Money Activity': 'Register',
      Expenses: 'Register',
      'Profit & Loss': 'Reports',
      'Cash Flow': 'Reports',
      'Tax Center': 'Reports',
      'Chart Of Accounts': 'Advanced',
      'Chart of Accounts': 'Advanced',
      'Bookkeeping Reports': 'Reports',
    }
    tab =
      legacy[tab] ||
      sectionTabs.Finance.find((t) => t.toLowerCase() === tab.toLowerCase()) ||
      tab
  }
  if (name === 'Production')
    tab =
      (
        {
          'Batch planner': 'Overview',
          'Batch runs': 'Production Runs',
          'Waste / adjustments': 'Waste & Adjustments',
        } as Record<string, string>
      )[tab] || tab
  if (
    name === 'Labels' &&
    ['My Labels', 'Saved Labels', 'Templates'].includes(tab)
  )
    tab = 'Labels'
  if (!sectionTabs[main]) main = 'Dashboard'
  const specialFilter =
    main === 'Inventory' && ['Low stock', 'Expiring soon'].includes(tab)
      ? tab
      : ''
  if (!sectionTabs[main].includes(tab)) tab = sectionTabs[main][0] || ''
  let page = main,
    sub = tab,
    filter = specialFilter || 'All items'
  if (main === 'Products') page = 'Products & Pricing'
  if (main === 'Inventory') {
    page = 'Pantry'
    sub =
      tab === 'Counts'
        ? 'Counts'
        : tab === 'Movements'
          ? 'Inventory ledger'
          : tab === 'Finished Goods'
            ? 'Finished Goods'
            : 'All items'
    if (
      ['Ingredients', 'Craft Materials', 'Packaging', 'Supplies'].includes(tab)
    )
      filter = tab === 'Craft Materials' ? 'Craft materials' : tab
  }
  if (main === 'Production') {
    page = tab === 'Recipes & Designs' ? 'Recipes' : 'Production'
    sub =
      (
        {
          Overview: 'Batch planner',
          'Production Runs': 'Batch runs',
          'Waste & Adjustments': 'Waste / adjustments',
        } as Record<string, string>
      )[tab] || tab
  }
  if (main === 'Purchasing') {
    page = tab === 'Purchases & Receipts' ? 'Finances' : 'Pantry'
    sub =
      tab === 'Purchases & Receipts'
        ? 'Receipt inbox'
        : tab === 'Suppliers'
          ? 'Vendors'
          : 'Purchase orders'
  }
  if (main === 'Sales') {
    page = 'Finances'
    sub = tab
  }
  if (main === 'Finance') {
    page = tab === 'Advanced reports' ? 'Reports' : 'Finances'
    sub =
      (
        {
          Advanced: 'Money activity',
          Reports: 'Bookkeeping reports',
          'Profit & Loss': 'Profit & loss',
          'Cash Flow': 'Cash flow',
          'Tax Center': 'Tax center',
          'Chart of Accounts': 'Chart of accounts',
        } as Record<string, string>
      )[tab] || tab
  }
  return { section: main, tab, page, sub, filter }
}
export const destinationHash = (route: Destination) =>
  '#' +
  [route.section, route.tab].filter(Boolean).map(encodeURIComponent).join('/')
export function parseWorkspaceHash(hash: string) {
  try {
    const [path, query] = hash.replace(/^#/, '').split('?')
    const [name, tab] = path.split('/').map(decodeURIComponent)
    return {
      ...destination(name || 'Dashboard', tab),
      query: new URLSearchParams(query),
    }
  } catch {
    return { ...destination('Dashboard'), query: new URLSearchParams() }
  }
}
