(() => {
  'use strict';

  const ROUTES = {
    'fixed-price': {
      title: '一口价',
      group: '库存管理',
      subtitle: '选择可用的一口价商品，批量生成销售出库单。',
      kind: 'inventory'
    },
    'sales-report': {
      title: '销售报表',
      group: '销售管理',
      subtitle: '查看出库单、收款状态和批量下单生成结果。',
      kind: 'sales'
    },
    'store-inventory': {
      title: '门店库存',
      group: '库存管理',
      subtitle: '门店库存页面占位。',
      kind: 'placeholder',
      description: '本次评审聚焦一口价库存批量下单与销售报表出库单闭环。'
    },
    'sales-detail': {
      title: '销售明细',
      group: '销售管理',
      subtitle: '销售明细页面占位。',
      kind: 'placeholder',
      description: '销售商品明细不在本次原型范围内，当前保留菜单信息架构入口。'
    },
    'after-sales': {
      title: '售后工单',
      group: '销售管理',
      subtitle: '查看销售订单提交的售后申请与操作日志。',
      kind: 'after-sales'
    },
    'inventory-report': {
      title: '库存报表',
      group: '报表管理',
      subtitle: '库存报表页面占位。',
      kind: 'placeholder',
      description: '库存报表不在本次原型范围内，当前保留菜单信息架构入口。'
    }
  };

  const REGIONS = {
    广东省: {
      深圳市: ['龙华区', '南山区', '福田区'],
      广州市: ['天河区', '白云区', '番禺区']
    },
    浙江省: {
      杭州市: ['西湖区', '滨江区', '余杭区']
    },
    江苏省: {
      南京市: ['鼓楼区', '建邺区', '玄武区']
    },
    上海市: {
      上海市: ['浦东新区', '徐汇区', '静安区']
    },
    北京市: {
      北京市: ['朝阳区', '海淀区', '东城区']
    }
  };

  const OUTBOUND_UNIT_ADDRESSES = {
    '有品-龙华大浪纷享城店': {
      province: '广东省',
      city: '深圳市',
      district: '龙华区',
      address: '大浪街道纷享城商业中心 1 层 L101（合成地址）',
      full: '广东省深圳市龙华区大浪街道纷享城商业中心 1 层 L101（合成地址）'
    },
    '深圳TOB销售仓': {
      province: '广东省',
      city: '深圳市',
      district: '龙华区',
      address: '观湖街道仓储物流园 B2 栋 102（合成地址）',
      full: '广东省深圳市龙华区观湖街道仓储物流园 B2 栋 102（合成地址）'
    }
  };
  const OUTBOUND_UNITS = Object.keys(OUTBOUND_UNIT_ADDRESSES);
  const SALESPEOPLE = ['销售员 A（演示）', '销售员 B（演示）'];
  const DEFAULT_OUTBOUND_PERSON = '出库员 A（演示）';
  const DEFAULT_ADDRESS = '演示路 88 号 A 座 101（合成地址）';
  const FLASHBACK_ACCOUNTS = [
    {
      phone: '13800001001',
      payable: true,
      balance: 12888
    },
    {
      phone: '13800001002',
      payable: true,
      balance: 500
    },
    {
      phone: '13800001003',
      payable: false,
      balance: 3000
    }
  ];

  function getUnitAddress(unit) {
    return OUTBOUND_UNIT_ADDRESSES[unit] || null;
  }

  function getCurrentAccount() {
    return FLASHBACK_ACCOUNTS.find((account) => account.phone === state.currentAccountPhone) || null;
  }

  function getAccountState(account) {
    if (!account) {
      return {
        key: 'unbound',
        label: '未绑定',
        capability: '未绑定',
        accountState: '无对应账户',
        tone: 'error'
      };
    }
    if (!account.payable) {
      return {
        key: 'unpayable',
        label: '不支持支付',
        capability: '不具备',
        accountState: '暂不支持付款',
        tone: 'error'
      };
    }
    return {
      key: 'payable',
      label: '具备支付能力',
      capability: '具备',
      accountState: '正常',
      tone: 'success'
    };
  }

  function validateFlashbackPayment(account, amount) {
    const payableAmount = Math.max(0, Number(amount) || 0);
    if (!account) {
      return {
        ok: false,
        code: 'unbound',
        label: '未绑定',
        tone: 'error',
        message: '登录手机号未绑定闪回有品账户，无法使用闪回有品账户支付'
      };
    }
    if (!account.payable) {
      return {
        ok: false,
        code: 'unpayable',
        label: '不支持支付',
        tone: 'error',
        message: '当前登录手机号对应的闪回有品账户不具备支付能力，不支持付款出库'
      };
    }
    if (account.balance + 0.005 < payableAmount) {
      return {
        ok: false,
        code: 'insufficient',
        label: '余额不足',
        tone: 'warning',
        message: `闪回有品账户余额不足，当前可用余额 ${formatCurrency(
          account.balance
        )}，需支付 ${formatCurrency(payableAmount)}`
      };
    }
    return {
      ok: true,
      code: 'ready',
      label: '可支付',
      tone: 'success',
      message: `当前登录手机号对应的闪回有品账户具备支付能力且余额充足；确认后将支付 ${formatCurrency(
        payableAmount
      )} 并生成对应采购订单。`
    };
  }

  function getOrderAddress(order) {
    if (!order) return '';
    const region = [order.province, order.city, order.district]
      .filter(Boolean)
      .join('');
    const detail = String(order.address || '').trim();
    return [region, detail].filter(Boolean).join(' ');
  }

  function renderSalesUnitCell(order) {
    const address = getOrderAddress(order);
    return `
      <span class="sales-unit-name">${escapeHtml(order.unit || '-')}</span>
      <span class="sales-unit-address">${escapeHtml(address || '未填写具体地址')}</span>
    `;
  }

  const initialInventory = [
    {
      id: 'inv-001',
      barcode: 'XM2026121123056-092',
      brand: '小米',
      model: '小米11售后机',
      fixedPrice: 1280,
      details: '8G+128G，黑色，轻微使用痕迹',
      imei: '861102050000001',
      unit: '深圳TOB销售仓',
      grade2c: '-',
      grade: 'B2',
      storage: '8G+128G',
      locked: true,
      orderState: 'locked',
      linkedOrderId: null,
      lockNote: '库存锁定',
      inboundAt: '2026-12-28 15:05:30'
    },
    {
      id: 'inv-002',
      barcode: 'CB2026122615963-884',
      brand: 'OPPO',
      model: 'OPPO 3007',
      fixedPrice: 680,
      details: '显示完美，正常零售机',
      imei: '887075020000002',
      unit: '深圳TOB销售仓',
      grade2c: '-',
      grade: 'B2',
      storage: '-',
      locked: false,
      orderState: 'available',
      linkedOrderId: null,
      lockNote: '',
      inboundAt: '2026-12-28 14:55:17'
    },
    {
      id: 'inv-003',
      barcode: 'CB2026122645683-783',
      brand: 'vivo',
      model: 'vivo S15 (5G)',
      fixedPrice: 1080,
      details: '全网通，8G+256G，正常零售机',
      imei: '860820060000003',
      unit: '深圳TOB销售仓',
      grade2c: '-',
      grade: 'B1',
      storage: '8G+256G',
      locked: false,
      orderState: 'available',
      linkedOrderId: null,
      lockNote: '',
      inboundAt: '2026-12-28 14:55:17'
    },
    {
      id: 'inv-004',
      barcode: 'CB2026122379026-216',
      brand: '华为',
      model: '华为 Pura70 Ultra',
      fixedPrice: 4980,
      details: '全网通，16G+512G，成色优',
      imei: '866805070000004',
      unit: '深圳TOB销售仓',
      grade2c: '-',
      grade: 'B1',
      storage: '16G+512G',
      locked: false,
      orderState: 'available',
      linkedOrderId: null,
      lockNote: '',
      inboundAt: '2026-12-28 14:55:17'
    },
    {
      id: 'inv-005',
      barcode: 'CS2026122308450-251',
      brand: 'vivo',
      model: 'vivo S16 (5G)',
      fixedPrice: 920,
      details: '全网通，8G+256G，2C检测不合格',
      imei: '868096060000005',
      unit: '深圳TOB销售仓',
      grade2c: '不合格',
      grade: 'B1',
      storage: '8G+256G',
      locked: false,
      orderState: 'available',
      linkedOrderId: null,
      lockNote: '',
      inboundAt: '2026-12-28 14:55:17'
    },
    {
      id: 'inv-006',
      barcode: 'CB2026122514151-453',
      brand: '其他手机',
      model: '公益回收机 A',
      fixedPrice: 360,
      details: '正常零售机',
      imei: '866194010000006',
      unit: '深圳TOB销售仓',
      grade2c: '-',
      grade: 'B2',
      storage: '-',
      locked: false,
      orderState: 'available',
      linkedOrderId: null,
      lockNote: '',
      inboundAt: '2026-12-28 11:53:24'
    },
    {
      id: 'inv-007',
      barcode: 'CB2026122448543-335',
      brand: '其他手机',
      model: '公益回收机 B',
      fixedPrice: 300,
      details: '正常零售机',
      imei: '866194010000007',
      unit: '深圳TOB销售仓',
      grade2c: '-',
      grade: 'B2',
      storage: '-',
      locked: false,
      orderState: 'available',
      linkedOrderId: null,
      lockNote: '',
      inboundAt: '2026-12-28 11:53:24'
    }
  ];

  const initialSalesOrders = [
    {
      id: 'YPSL2026122200002',
      customer: '零售客户（演示）',
      phone: '13800000001',
      unit: '有品-龙华大浪纷享城店',
      quantity: 0,
      status: '撤销',
      price: 0,
      transactionNo: '-',
      createdAt: '2026-12-22 18:25:53',
      salesperson: '销售员 A（演示）',
      outboundPerson: '-',
      remark: '演示撤销单',
      paymentMethod: '',
      batchId: null,
      inventoryIds: [],
      province: '广东省',
      city: '深圳市',
      district: '龙华区',
      address: getUnitAddress('有品-龙华大浪纷享城店').address
    },
    {
      id: 'YPSL2025112600005',
      customer: '零售客户（演示）',
      phone: '13800000002',
      unit: '有品-龙华大浪纷享城店',
      quantity: 1,
      status: '已出库',
      price: 757,
      transactionNo: 'PY2025112870488N',
      createdAt: '2025-11-26 17:55:09',
      salesperson: '销售员 A（演示）',
      outboundPerson: '出库员 A（演示）',
      remark: '历史演示数据',
      paymentMethod: '微信',
      batchId: null,
      inventoryIds: [],
      barcode: 'CB2025112610831-445',
      brand: 'OPPO',
      model: 'OPPO Find X7',
      imei: '869112040000011',
      province: '广东省',
      city: '深圳市',
      district: '龙华区',
      address: getUnitAddress('有品-龙华大浪纷享城店').address
    },
    {
      id: 'YPSL2025112000001',
      customer: '零售客户（演示）',
      phone: '13800000003',
      unit: '有品-龙华大浪纷享城店',
      quantity: 2,
      status: '已出库',
      price: 2628,
      transactionNo: 'PY2025112243786N',
      createdAt: '2025-11-20 10:40:20',
      salesperson: '销售员 A（演示）',
      outboundPerson: '出库员 A（演示）',
      remark: '历史演示数据',
      paymentMethod: '支付宝',
      batchId: null,
      inventoryIds: [],
      barcode: 'XM2025112044128-318',
      brand: '小米',
      model: '小米14 Pro',
      imei: '869112040000012',
      province: '广东省',
      city: '深圳市',
      district: '龙华区',
      address: getUnitAddress('有品-龙华大浪纷享城店').address
    },
    {
      id: 'YPSL2025110700001',
      customer: '零售客户（演示）',
      phone: '13800000004',
      unit: '有品-龙华大浪纷享城店',
      quantity: 0,
      status: '撤销',
      price: 0,
      transactionNo: '-',
      createdAt: '2025-11-07 11:02:50',
      salesperson: '销售员 B（演示）',
      outboundPerson: '-',
      remark: '历史演示数据',
      paymentMethod: '',
      batchId: null,
      inventoryIds: [],
      province: '广东省',
      city: '深圳市',
      district: '龙华区',
      address: getUnitAddress('有品-龙华大浪纷享城店').address
    },
    {
      id: 'YPSL2025110100003',
      customer: '零售客户（演示）',
      phone: '13800000005',
      unit: '有品-龙华大浪纷享城店',
      quantity: 1,
      status: '已出库',
      price: 1575,
      transactionNo: 'PY2025110116086N',
      createdAt: '2025-11-01 15:57:09',
      salesperson: '销售员 B（演示）',
      outboundPerson: '出库员 A（演示）',
      remark: '历史演示数据',
      paymentMethod: '微信',
      batchId: null,
      inventoryIds: [],
      barcode: 'HW2025110193725-620',
      brand: '华为',
      model: '华为 Mate60 Pro',
      imei: '869112040000013',
      province: '广东省',
      city: '深圳市',
      district: '龙华区',
      address: getUnitAddress('有品-龙华大浪纷享城店').address
    },
    {
      id: 'YPSL2025102500003',
      customer: '零售客户（演示）',
      phone: '13800000006',
      unit: '有品-龙华大浪纷享城店',
      quantity: 1,
      status: '已出库',
      price: 1000,
      transactionNo: 'PY202510251974N',
      createdAt: '2025-10-25 18:15:46',
      salesperson: '销售员 B（演示）',
      outboundPerson: '出库员 A（演示）',
      remark: '历史演示数据',
      paymentMethod: '支付宝',
      batchId: null,
      inventoryIds: [],
      barcode: 'VI2025102578412-902',
      brand: 'vivo',
      model: 'vivo X100',
      imei: '869112040000014',
      province: '广东省',
      city: '深圳市',
      district: '龙华区',
      address: getUnitAddress('有品-龙华大浪纷享城店').address
    }
  ];

  const initialAfterSalesOrders = [
    {
      id: 'AS202612270001',
      salesOrderId: 'YPSL2025112600005',
      barcode: 'CB2025112610831-445',
      brand: 'OPPO',
      model: 'OPPO Find X7',
      imei: '869112040000011',
      customer: '零售客户（演示）',
      phone: '13800000002',
      unit: '有品-龙华大浪纷享城店',
      status: '待检测审核',
      source: '闪回有品售后',
      afterSaleMethod: '退货退款',
      afterSaleType: '质量问题',
      reason: '屏幕偶发闪烁',
      description: '开机后屏幕偶发闪烁，重启后仍会出现',
      courierNo: 'SF13800000001',
      submittedAt: '2026-12-27 14:20:00',
      logs: [
        {
          time: '2026-12-27 14:20:00',
          operator: '售后专员 A（演示）',
          newStatus: '待检测审核',
          oldStatus: '-',
          remark: '您的售后申请已提交检测审核，快递单号：SF13800000001，24h内出结果',
          reason: '屏幕偶发闪烁'
        }
      ]
    },
    {
      id: 'AS202612250001',
      salesOrderId: 'YPSL2025110100003',
      barcode: 'HW2025110193725-620',
      brand: '华为',
      model: '华为 Mate60 Pro',
      imei: '869112040000013',
      customer: '零售客户（演示）',
      phone: '13800000005',
      unit: '有品-龙华大浪纷享城店',
      status: '检测完成',
      source: '闪回有品售后',
      afterSaleMethod: '换货',
      afterSaleType: '功能异常',
      reason: '充电异常',
      description: '插上充电器后偶发无法识别',
      courierNo: 'YT13800000002',
      submittedAt: '2026-12-25 10:35:18',
      logs: [
        {
          time: '2026-12-25 10:35:18',
          operator: '售后专员 A（演示）',
          newStatus: '待检测审核',
          oldStatus: '-',
          remark: '您的售后申请已提交检测审核，快递单号：YT13800000002，24h内出结果',
          reason: '充电异常'
        },
        {
          time: '2026-12-25 18:05:42',
          operator: '检测员 B（演示）',
          newStatus: '检测完成',
          oldStatus: '待检测审核',
          remark: '检测确认充电接口异常，已进入换货处理（演示）',
          reason: '充电异常'
        }
      ]
    }
  ];

  const state = {
    route: 'fixed-price',
    inventory: initialInventory.map((item) => ({ ...item })),
    salesOrders: initialSalesOrders.map((order) => ({ ...order, inventoryIds: [...order.inventoryIds] })),
    afterSalesOrders: initialAfterSalesOrders.map((order) => ({
      ...order,
      logs: order.logs.map((log) => ({ ...log }))
    })),
    purchaseOrders: [],
    currentAccountPhone: FLASHBACK_ACCOUNTS[0].phone,
    selectedIds: new Set(),
    highlightedOrderIds: new Set(),
    highlightedAfterSalesIds: new Set(),
    filters: {
      inventory: {
        barcode: '',
        brand: 'all',
        unit: 'all',
        model: '',
        grade2c: 'all',
        grade: 'all',
        lock: 'all'
      },
      sales: {
        number: '',
        unit: 'all',
        status: 'all',
        payment: 'all'
      }
    },
    lastBatchId: null,
    batchDismissed: false,
    batchSequence: 1,
    orderSequence: 1,
    transactionSequence: 1,
    purchaseSequence: 1,
    afterSalesSequence: 1
  };

  let activeModal = null;

  const dom = {};

  function cacheDom() {
    dom.headerTitle = document.getElementById('admin-header-title');
    dom.headerExportBtn = document.getElementById('header-export-btn');
    dom.headerAppBtn = document.getElementById('header-app-btn');
    dom.headerAppCount = document.getElementById('header-app-count');
    dom.loginAccountSelect = document.getElementById('login-account-select');
    dom.breadcrumbGroup = document.getElementById('breadcrumb-group');
    dom.breadcrumbPage = document.getElementById('breadcrumb-page');
    dom.pageTitle = document.getElementById('page-title');
    dom.pageSubtitle = document.getElementById('page-subtitle');
    dom.fixedPricePage = document.getElementById('fixed-price-page');
    dom.salesReportPage = document.getElementById('sales-report-page');
    dom.afterSalesPage = document.getElementById('after-sales-page');
    dom.placeholderPage = document.getElementById('placeholder-page');
    dom.placeholderTitle = document.getElementById('placeholder-title');
    dom.placeholderDescription = document.getElementById('placeholder-description');

    dom.inventoryBarcode = document.getElementById('inventory-barcode-filter');
    dom.inventoryBrand = document.getElementById('inventory-brand-filter');
    dom.inventoryUnit = document.getElementById('inventory-unit-filter');
    dom.inventoryModel = document.getElementById('inventory-model-filter');
    dom.inventoryGrade2c = document.getElementById('inventory-grade2c-filter');
    dom.inventoryResetBtn = document.getElementById('inventory-reset-btn');
    dom.inventoryQueryBtn = document.getElementById('inventory-query-btn');
    dom.inventoryExpandBtn = document.getElementById('inventory-expand-btn');
    dom.inventoryExtraFilters = document.getElementById('inventory-extra-filters');
    dom.inventoryGrade = document.getElementById('inventory-grade-filter');
    dom.inventoryLock = document.getElementById('inventory-lock-filter');
    dom.batchOrderBtn = document.getElementById('batch-order-btn');
    dom.batchCount = document.getElementById('batch-count');
    dom.inventoryExportBtn = document.getElementById('inventory-export-btn');
    dom.inventoryRefreshBtn = document.getElementById('inventory-refresh-btn');
    dom.inventorySelectionBar = document.getElementById('inventory-selection-bar');
    dom.selectionCount = document.getElementById('selection-count');
    dom.selectionTotal = document.getElementById('selection-total');
    dom.clearSelectionBtn = document.getElementById('clear-selection-btn');
    dom.inventoryTable = document.getElementById('inventory-table');
    dom.inventorySelectAll = document.getElementById('inventory-select-all');
    dom.inventoryTableBody = document.getElementById('inventory-table-body');
    dom.inventoryTableSummary = document.getElementById('inventory-table-summary');

    dom.salesNumber = document.getElementById('sales-number-filter');
    dom.salesUnit = document.getElementById('sales-unit-filter');
    dom.salesResetBtn = document.getElementById('sales-reset-btn');
    dom.salesQueryBtn = document.getElementById('sales-query-btn');
    dom.salesExpandBtn = document.getElementById('sales-expand-btn');
    dom.salesExtraFilters = document.getElementById('sales-extra-filters');
    dom.salesStatus = document.getElementById('sales-status-filter');
    dom.salesPayment = document.getElementById('sales-payment-filter');
    dom.salesNewBtn = document.getElementById('sales-new-btn');
    dom.salesExportBtn = document.getElementById('sales-export-btn');
    dom.salesRefreshBtn = document.getElementById('sales-refresh-btn');
    dom.salesBatchBanner = document.getElementById('sales-batch-banner');
    dom.salesBatchBannerTitle = document.getElementById('sales-batch-banner-title');
    dom.salesBatchBannerDesc = document.getElementById('sales-batch-banner-desc');
    dom.salesBatchDismissBtn = document.getElementById('sales-batch-dismiss-btn');
    dom.salesBatchPayBtn = document.getElementById('sales-batch-pay-btn');
    dom.salesTableBody = document.getElementById('sales-table-body');
    dom.salesTableSummary = document.getElementById('sales-table-summary');

    dom.afterSalesTableBody = document.getElementById('after-sales-table-body');
    dom.afterSalesTableSummary = document.getElementById('after-sales-table-summary');
    dom.afterSalesTableFooter = document.getElementById('after-sales-table-footer');

    dom.modalRoot = document.getElementById('modal-root');
    dom.toastRegion = document.getElementById('toast-region');
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatMoney(value) {
    const amount = Number(value) || 0;
    return amount.toLocaleString('zh-CN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function formatCurrency(value) {
    return `¥${formatMoney(value)}`;
  }

  function formatNow() {
    const now = new Date();
    const pad = (value) => String(value).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(
      now.getHours()
    )}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  }

  function maskPhone(phone) {
    const raw = String(phone || '').trim();
    if (/^\d{11}$/.test(raw)) {
      return `${raw.slice(0, 3)}****${raw.slice(-4)}`;
    }
    return raw || '-';
  }

  function getAccountOptionText(account) {
    if (!account) return '';
    if (!account.payable) return `${maskPhone(account.phone)} · 不支持支付`;
    return `${maskPhone(account.phone)} · 余额 ${formatCurrency(account.balance)}`;
  }

  function getCurrentAccountPurchaseOrders() {
    return state.purchaseOrders.filter(
      (purchaseOrder) => purchaseOrder.accountPhone === state.currentAccountPhone
    );
  }

  function renderAccountControls() {
    if (!dom.loginAccountSelect) return;
    dom.loginAccountSelect.innerHTML = FLASHBACK_ACCOUNTS.map(
      (account) =>
        `<option value="${escapeHtml(account.phone)}">${escapeHtml(
          getAccountOptionText(account)
        )}</option>`
    ).join('');
    dom.loginAccountSelect.value = state.currentAccountPhone;
    const currentAccount = getCurrentAccount();
    dom.loginAccountSelect.title = currentAccount
      ? getAccountOptionText(currentAccount)
      : '请选择登录手机号';

    const orderCount = getCurrentAccountPurchaseOrders().length;
    dom.headerAppCount.hidden = orderCount === 0;
    dom.headerAppCount.textContent = String(orderCount);
    dom.headerAppBtn.setAttribute(
      'aria-label',
      orderCount > 0
        ? `打开闪回有品 App 查看当前账户 ${orderCount} 笔采购订单`
        : '打开闪回有品 App 查看采购订单'
    );
  }

  function nextOrderNumber() {
    const sequence = String(state.orderSequence++).padStart(5, '0');
    return `YPSL20261228${sequence}`;
  }

  function peekOrderNumber() {
    const sequence = String(state.orderSequence).padStart(5, '0');
    return `YPSL20261228${sequence}`;
  }

  function nextTransactionNumber(paymentMethod) {
    const prefix =
      paymentMethod === '闪回有品账户' ? 'SF' : paymentMethod === '支付宝' ? 'ZFB' : 'WX';
    const sequence = String(state.transactionSequence++).padStart(6, '0');
    return `${prefix}20261228${sequence}`;
  }

  function nextBatchId() {
    const sequence = String(state.batchSequence++).padStart(4, '0');
    return `PC20261228${sequence}`;
  }

  function nextPurchaseOrderNumber() {
    const sequence = String(state.purchaseSequence++).padStart(5, '0');
    return `CG20261228${sequence}`;
  }

  function nextAfterSalesNumber() {
    const sequence = String(state.afterSalesSequence++).padStart(4, '0');
    return `AS20261228${sequence}`;
  }

  function findInventoryItem(id) {
    return state.inventory.find((item) => item.id === id) || null;
  }

  function findSalesOrder(id) {
    return state.salesOrders.find((order) => order.id === id) || null;
  }

  function findAfterSalesOrder(id) {
    return state.afterSalesOrders.find((order) => order.id === id) || null;
  }

  function getOrderProductInfo(order) {
    if (!order) {
      return {
        barcode: '-',
        brand: '一口价商品',
        model: '-',
        imei: '-',
        unit: '-',
        price: 0
      };
    }
    const linkedItem =
      (Array.isArray(order.inventoryIds)
        ? order.inventoryIds.map(findInventoryItem).find(Boolean)
        : null) || null;
    return {
      barcode: linkedItem?.barcode || order.barcode || '-',
      brand: linkedItem?.brand || order.brand || '一口价商品',
      model: linkedItem?.model || order.model || '历史销售商品',
      imei: linkedItem?.imei || order.imei || '-',
      unit: order.unit || linkedItem?.unit || '-',
      price:
        Number(linkedItem?.fixedPrice ?? order.price) ||
        Number(order.price) ||
        0
    };
  }

  function getOrderProductsForModal(order) {
    if (!order) return [];
    const linkedItems = (Array.isArray(order.inventoryIds) ? order.inventoryIds : [])
      .map(findInventoryItem)
      .filter(Boolean);
    if (linkedItems.length > 0) return linkedItems;
    if (!order.barcode && !order.brand && !order.model && !order.imei) return [];
    const product = getOrderProductInfo(order);
    return [
      {
        id: `order-product-${order.id}`,
        barcode: product.barcode,
        brand: product.brand,
        model: product.model,
        imei: product.imei,
        unit: product.unit,
        fixedPrice: product.price
      }
    ];
  }

  function isValidCourierNumber(value) {
    return /^[A-Za-z0-9-]{6,30}$/.test(String(value || '').trim());
  }

  function getRouteFromHash() {
    const key = window.location.hash.replace(/^#/, '') || 'fixed-price';
    return ROUTES[key] ? key : 'fixed-price';
  }

  function renderRoute() {
    state.route = getRouteFromHash();
    const route = ROUTES[state.route];

    dom.fixedPricePage.hidden = state.route !== 'fixed-price';
    dom.salesReportPage.hidden = state.route !== 'sales-report';
    dom.afterSalesPage.hidden = state.route !== 'after-sales';
    dom.placeholderPage.hidden = route.kind !== 'placeholder';

    document.querySelectorAll('.nav-item[data-nav]').forEach((item) => {
      const active = item.dataset.nav === state.route;
      item.classList.toggle('is-active', active);
      if (active) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });

    dom.headerTitle.textContent = route.title;
    dom.breadcrumbGroup.textContent = route.group;
    dom.breadcrumbPage.textContent = route.title;
    dom.pageTitle.textContent = route.title;
    dom.pageSubtitle.textContent = route.subtitle;
    document.title = `${route.title}｜闪回有品`;

    dom.headerExportBtn.disabled = route.kind === 'placeholder';
    dom.headerExportBtn.textContent = '导出列表';

    if (route.kind === 'placeholder') {
      dom.placeholderTitle.textContent = `${route.title}菜单入口`;
      dom.placeholderDescription.textContent = route.description;
    }

    renderInventory();
    renderSales();
    renderAfterSales();
  }

  function goToRoute(routeId) {
    const targetRoute = ROUTES[routeId] ? routeId : 'fixed-price';
    const targetHash = `#${targetRoute}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, '', targetHash);
    }
    renderRoute();
  }

  function showToast(message, type = 'info', action = null) {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const iconPath =
      type === 'success'
        ? 'M4 10.5 8 14.5 16 6.5'
        : type === 'error'
          ? 'M6 6l8 8M14 6l-8 8'
          : type === 'warning'
            ? 'M10 3.5 17 16H3L10 3.5ZM10 8v3.5M10 14h.01'
            : 'M10 9v5M10 6h.01M17.5 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z';
    toast.innerHTML = `
      <svg class="toast-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="${iconPath}" />
      </svg>
      <span class="toast-copy">${escapeHtml(message)}</span>
      ${
        action
          ? `<button class="toast-action" type="button">${escapeHtml(action.label)}</button>`
          : ''
      }
    `;
    dom.toastRegion.append(toast);
    let removeTimer = null;
    const dismiss = () => {
      window.clearTimeout(removeTimer);
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(4px)';
      window.setTimeout(() => toast.remove(), 170);
    };
    removeTimer = window.setTimeout(dismiss, action ? 5200 : 3400);
    if (action) {
      toast.querySelector('.toast-action')?.addEventListener('click', () => {
        window.clearTimeout(removeTimer);
        toast.remove();
        action.onClick();
      });
    }
  }

  function getFilteredInventory() {
    const filters = state.filters.inventory;
    const keyword = filters.barcode.trim().toLowerCase();
    const modelKeyword = filters.model.trim().toLowerCase();
    return state.inventory.filter((item) => {
      if (keyword && !item.barcode.toLowerCase().includes(keyword)) return false;
      if (filters.brand !== 'all' && item.brand !== filters.brand) return false;
      if (filters.unit !== 'all' && item.unit !== filters.unit) return false;
      if (modelKeyword && !item.model.toLowerCase().includes(modelKeyword)) return false;
      if (filters.grade2c !== 'all' && item.grade2c !== filters.grade2c) return false;
      if (filters.grade !== 'all' && item.grade !== filters.grade) return false;
      if (filters.lock === 'no' && item.locked) return false;
      if (filters.lock === 'yes' && !item.locked) return false;
      return true;
    });
  }

  function getSelectedInventoryItems() {
    return state.inventory.filter((item) => state.selectedIds.has(item.id) && !item.locked);
  }

  function pruneSelection() {
    Array.from(state.selectedIds).forEach((id) => {
      const item = findInventoryItem(id);
      if (!item || item.locked) state.selectedIds.delete(id);
    });
  }

  function renderInventory() {
    pruneSelection();
    const filteredItems = getFilteredInventory();
    const selectableVisible = filteredItems.filter((item) => !item.locked);
    const selectedItems = getSelectedInventoryItems();
    const selectedCount = selectedItems.length;
    const selectedTotal = selectedItems.reduce((sum, item) => sum + item.fixedPrice, 0);

    dom.batchOrderBtn.disabled = selectedCount === 0;
    dom.batchOrderBtn.setAttribute(
      'aria-label',
      selectedCount > 0 ? `批量下单，已选择 ${selectedCount} 件商品` : '批量下单，请先选择商品'
    );
    dom.batchCount.hidden = selectedCount === 0;
    dom.batchCount.textContent = String(selectedCount);
    dom.inventorySelectionBar.hidden = selectedCount === 0;
    dom.selectionCount.textContent = String(selectedCount);
    dom.selectionTotal.textContent = formatCurrency(selectedTotal);

    if (filteredItems.length === 0) {
      dom.inventoryTableBody.innerHTML = `
        <tr class="is-empty-row">
          <td colspan="14">
            <strong>没有符合条件的一口价商品</strong><br />
            请调整机型、检测等级、库存锁定或其他筛选条件后重新查询。
          </td>
        </tr>
      `;
    } else {
      dom.inventoryTableBody.innerHTML = filteredItems
        .map((item) => {
          const selected = state.selectedIds.has(item.id);
          const lockStatus = item.locked
            ? `<span class="status-badge status-locked" title="${escapeHtml(
                item.lockNote || '库存锁定'
              )}">是</span>`
            : '否';
          let operation = '';
          if (item.locked) {
            const label =
              item.orderState === 'pending'
                ? '待付款'
                : item.orderState === 'ordered'
                  ? '已下单'
                  : '已锁定';
            operation = `<button class="link-btn" type="button" disabled title="${escapeHtml(
              item.lockNote || '库存已锁定，不可重复下单'
            )}">${label}</button>`;
          } else {
            operation = `<button class="link-btn row-select-btn" type="button" data-id="${escapeHtml(
              item.id
            )}" aria-pressed="${selected}">${selected ? '取消选择' : '选择'}</button>`;
          }
          return `
            <tr
              data-inventory-id="${escapeHtml(item.id)}"
              class="${selected ? 'is-selected' : ''} ${item.locked ? 'is-locked' : ''}"
            >
              <td class="check-cell">
                <input
                  class="row-checkbox"
                  type="checkbox"
                  data-id="${escapeHtml(item.id)}"
                  aria-label="选择 ${escapeHtml(item.barcode)} ${escapeHtml(item.model)}"
                  ${selected ? 'checked' : ''}
                  ${item.locked ? 'disabled title="库存已锁定，不可下单"' : ''}
                />
              </td>
              <td class="barcode-cell">${escapeHtml(item.barcode)}</td>
              <td>${escapeHtml(item.brand)}</td>
              <td class="model-cell">${escapeHtml(item.model)}</td>
              <td class="price-cell">${item.fixedPrice > 0 ? formatCurrency(item.fixedPrice) : '-'}</td>
              <td class="detail-cell" title="${escapeHtml(item.details)}">${escapeHtml(item.details)}</td>
              <td class="imei-cell">${escapeHtml(item.imei)}</td>
              <td class="unit-cell">${escapeHtml(item.unit)}</td>
              <td>${escapeHtml(item.grade2c)}</td>
              <td>${escapeHtml(item.grade)}</td>
              <td>${escapeHtml(item.storage)}</td>
              <td>${lockStatus}</td>
              <td class="date-cell">${escapeHtml(item.inboundAt)}</td>
              <td class="operation-cell">${operation}</td>
            </tr>
          `;
        })
        .join('');
    }

    const selectedVisibleCount = selectableVisible.filter((item) =>
      state.selectedIds.has(item.id)
    ).length;
    const selectAllAvailable = selectableVisible.length > 0;
    dom.inventorySelectAll.disabled = !selectAllAvailable;
    dom.inventorySelectAll.checked =
      selectAllAvailable && selectedVisibleCount === selectableVisible.length;
    dom.inventorySelectAll.indeterminate =
      selectedVisibleCount > 0 && selectedVisibleCount < selectableVisible.length;

    dom.inventoryTableSummary.textContent = `共 ${filteredItems.length} 条记录 · 可下单 ${
      selectableVisible.length
    } 条`;
  }

  function toggleInventorySelection(id) {
    const item = findInventoryItem(id);
    if (!item || item.locked) return;
    if (state.selectedIds.has(id)) state.selectedIds.delete(id);
    else state.selectedIds.add(id);
    renderInventory();
  }

  function applyInventoryFilters() {
    state.filters.inventory = {
      barcode: dom.inventoryBarcode.value.trim(),
      brand: dom.inventoryBrand.value,
      unit: dom.inventoryUnit.value,
      model: dom.inventoryModel.value.trim(),
      grade2c: dom.inventoryGrade2c.value,
      grade: dom.inventoryGrade.value,
      lock: dom.inventoryLock.value
    };
    renderInventory();
  }

  function resetInventoryFilters() {
    dom.inventoryBarcode.value = '';
    dom.inventoryBrand.value = 'all';
    dom.inventoryUnit.value = 'all';
    dom.inventoryModel.value = '';
    dom.inventoryGrade2c.value = 'all';
    dom.inventoryGrade.value = 'all';
    dom.inventoryLock.value = 'all';
    state.filters.inventory = {
      barcode: '',
      brand: 'all',
      unit: 'all',
      model: '',
      grade2c: 'all',
      grade: 'all',
      lock: 'all'
    };
    renderInventory();
  }

  function setExpandButtonState(button, expanded) {
    button.setAttribute('aria-expanded', String(expanded));
    const svg = button.querySelector('svg');
    button.innerHTML = `${expanded ? '收起' : '展开'} ${svg ? svg.outerHTML : ''}`;
  }

  function toggleExpand(button, panel) {
    const expanded = button.getAttribute('aria-expanded') === 'true';
    const next = !expanded;
    panel.hidden = !next;
    setExpandButtonState(button, next);
  }

  function renderSales() {
    const filteredOrders = getFilteredSales();
    const batchPendingOrders = state.lastBatchId
      ? state.salesOrders.filter(
          (order) => order.batchId === state.lastBatchId && order.status === '待付款'
        )
      : [];
    const filteredOrderIds = new Set(filteredOrders.map((order) => order.id));
    const showBanner = batchPendingOrders.length > 0 && !state.batchDismissed;
    const visibleBatchPendingOrders = batchPendingOrders.filter((order) =>
      filteredOrderIds.has(order.id)
    );
    const showFilteredBanner = showBanner && visibleBatchPendingOrders.length > 0;
    dom.salesBatchBanner.hidden = !showFilteredBanner;

    if (showFilteredBanner) {
      const batchTotal = visibleBatchPendingOrders.reduce((sum, order) => sum + order.price, 0);
      dom.salesBatchBannerTitle.textContent = `本次批量下单已生成 ${visibleBatchPendingOrders.length} 张待付款出库单`;
      dom.salesBatchBannerDesc.textContent = `合计 ${formatCurrency(
        batchTotal
      )} · 点击「继续付款」可选择收款方式`;
    }

    if (filteredOrders.length === 0) {
      dom.salesTableBody.innerHTML = `
        <tr class="is-empty-row">
          <td colspan="13">
            <strong>没有符合条件的出库单</strong><br />
            请调整出库单号、收货单位、状态或收款方式后重新查询。
          </td>
        </tr>
      `;
    } else {
      dom.salesTableBody.innerHTML = filteredOrders
        .map((order) => {
          const statusClass =
            order.status === '待付款'
              ? 'status-pending'
              : order.status === '已出库'
                ? 'status-paid'
                : 'status-canceled';
          const actionLabel = order.status === '待付款' ? '去付款' : '查看';
          const actionType = order.status === '待付款' ? 'pay' : 'view';
          const highlighted = state.highlightedOrderIds.has(order.id);
          const displayQuantity = order.status === '撤销' ? 0 : order.quantity || 0;
          const displayPrice = order.status === '撤销' ? 0 : order.price || 0;
          const canApplyAfterSales = order.status === '已出库';
          return `
            <tr data-sales-id="${escapeHtml(order.id)}" class="${highlighted ? 'is-new-row' : ''}">
              <td>${escapeHtml(order.customer)}</td>
              <td>${escapeHtml(maskPhone(order.phone))}</td>
              <td class="imei-cell">
                ${escapeHtml(order.id)}
                ${highlighted ? '<span class="status-new-tag">本次</span>' : ''}
              </td>
              <td class="unit-cell sales-unit-cell">${renderSalesUnitCell(order)}</td>
              <td class="num-cell">${displayQuantity}</td>
              <td><span class="status-badge ${statusClass}">${escapeHtml(order.status)}</span></td>
              <td class="num-cell price-cell">${displayPrice > 0 ? formatCurrency(displayPrice) : '0'}</td>
              <td class="imei-cell">${escapeHtml(order.transactionNo || '-')}</td>
              <td class="date-cell">${escapeHtml(order.createdAt)}</td>
              <td>${escapeHtml(order.salesperson)}</td>
              <td>${escapeHtml(order.outboundPerson || '-')}</td>
              <td class="remark-cell" title="${escapeHtml(order.remark || '-')}">${escapeHtml(
                order.remark || '-'
              )}</td>
              <td class="operation-cell">
                <div class="operation-actions">
                  <button
                    class="link-btn"
                    type="button"
                    data-sales-action="${actionType}"
                    data-id="${escapeHtml(order.id)}"
                  >
                    ${actionLabel}
                  </button>
                  ${
                    canApplyAfterSales
                      ? `<button
                          class="link-btn"
                          type="button"
                          data-sales-action="after-sales"
                          data-id="${escapeHtml(order.id)}"
                        >
                          售后
                        </button>`
                      : ''
                  }
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    }

    dom.salesTableSummary.textContent = `共 ${filteredOrders.length} 条记录`;
  }

  function getFilteredSales() {
    const filters = state.filters.sales;
    const keyword = filters.number.trim().toLowerCase();
    return state.salesOrders.filter((order) => {
      if (keyword && !order.id.toLowerCase().includes(keyword)) return false;
      if (filters.unit !== 'all' && order.unit !== filters.unit) return false;
      if (filters.status !== 'all' && order.status !== filters.status) return false;
      if (filters.payment !== 'all' && order.paymentMethod !== filters.payment) return false;
      return true;
    });
  }

  function applySalesFilters() {
    state.filters.sales = {
      number: dom.salesNumber.value.trim(),
      unit: dom.salesUnit.value,
      status: dom.salesStatus.value,
      payment: dom.salesPayment.value
    };
    renderSales();
  }

  function resetSalesFilters() {
    dom.salesNumber.value = '';
    dom.salesUnit.value = 'all';
    dom.salesStatus.value = 'all';
    dom.salesPayment.value = 'all';
    state.filters.sales = {
      number: '',
      unit: 'all',
      status: 'all',
      payment: 'all'
    };
    renderSales();
  }

  function getAfterSalesStatusClass(status) {
    if (status === '待检测审核') return 'status-pending';
    if (status === '检测完成' || status === '已完成') return 'status-paid';
    return 'status-canceled';
  }

  function renderAfterSales() {
    if (!dom.afterSalesTableBody) return;
    const orders = state.afterSalesOrders;
    if (orders.length === 0) {
      dom.afterSalesTableBody.innerHTML = `
        <tr class="is-empty-row">
          <td colspan="10">
            <strong>暂无售后工单</strong><br />
            请在销售报表中选择「已出库」订单并发起售后。
          </td>
        </tr>
      `;
    } else {
      dom.afterSalesTableBody.innerHTML = orders
        .map((order) => {
          const highlighted = state.highlightedAfterSalesIds.has(order.id);
          return `
            <tr data-after-sales-id="${escapeHtml(order.id)}" class="${highlighted ? 'is-new-row' : ''}">
              <td class="imei-cell">
                ${escapeHtml(order.id)}
                ${highlighted ? '<span class="status-new-tag">本次</span>' : ''}
              </td>
              <td class="barcode-cell">${escapeHtml(order.barcode || '-')}</td>
              <td class="after-sales-model-cell">
                <strong>${escapeHtml(order.brand || '一口价商品')}</strong>
                <span>${escapeHtml(order.model || '-')}</span>
              </td>
              <td class="imei-cell">${escapeHtml(order.salesOrderId || '-')}</td>
              <td>
                <span class="status-badge ${getAfterSalesStatusClass(order.status)}">
                  ${escapeHtml(order.status)}
                </span>
              </td>
              <td>${escapeHtml(order.source || '-')}</td>
              <td>${escapeHtml(order.afterSaleType || '-')}</td>
              <td class="imei-cell courier-cell">${escapeHtml(order.courierNo || '-')}</td>
              <td class="date-cell">${escapeHtml(order.submittedAt || '-')}</td>
              <td class="operation-cell after-sales-operation-cell">
                <div class="operation-actions">
                  <button
                    class="link-btn"
                    type="button"
                    data-after-sales-action="log"
                    data-id="${escapeHtml(order.id)}"
                  >
                    日志
                  </button>
                  <button
                    class="link-btn"
                    type="button"
                    data-after-sales-action="detail"
                    data-id="${escapeHtml(order.id)}"
                  >
                    工单
                  </button>
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    }

    dom.afterSalesTableSummary.textContent = `共 ${orders.length} 条工单`;
    dom.afterSalesTableFooter.textContent = `共 ${orders.length} 条记录`;
  }

  function csvEscape(value) {
    const text = String(value ?? '');
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }

  function downloadCsv(filename, rows) {
    const csv = `\uFEFF${rows.map((row) => row.map(csvEscape).join(',')).join('\r\n')}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportInventory() {
    const items = getFilteredInventory();
    const rows = [
      [
        '条码',
        '品牌',
        '机型',
        '一口价',
        '检测详情',
        'IMEI',
        '单位',
        '2C检测等级',
        '检测级别',
        '存储容量',
        '库存锁定',
        '入库日期'
      ],
      ...items.map((item) => [
        item.barcode,
        item.brand,
        item.model,
        item.fixedPrice,
        item.details,
        item.imei,
        item.unit,
        item.grade2c,
        item.grade,
        item.storage,
        item.locked ? '是' : '否',
        item.inboundAt
      ])
    ];
    downloadCsv('一口价库存-脱敏演示.csv', rows);
    showToast(`已导出 ${items.length} 条一口价库存（合成数据）`, 'success');
  }

  function exportSales() {
    const orders = getFilteredSales();
    const rows = [
      [
        '客户名称',
        '电话',
        '出库单号',
        '收货单位',
        '数量',
        '出库单状态',
        '销售价格',
        '交易流水号',
        '创建日期',
        '销售人',
        '出库人',
        '收货地址',
        '收款方式',
        '备注'
      ],
      ...orders.map((order) => [
        order.customer,
        maskPhone(order.phone),
        order.id,
        order.unit,
        order.status === '撤销' ? 0 : order.quantity,
        order.status,
        order.status === '撤销' ? 0 : order.price,
        order.transactionNo || '-',
        order.createdAt,
        order.salesperson,
        order.outboundPerson || '-',
        getOrderAddress(order) || '-',
        order.paymentMethod || '-',
        order.remark || '-'
      ])
    ];
    downloadCsv('销售报表-脱敏演示.csv', rows);
    showToast(`已导出 ${orders.length} 条出库单（合成数据）`, 'success');
  }

  function exportAfterSales() {
    const orders = state.afterSalesOrders;
    const rows = [
      [
        '工单号',
        '条码',
        '品牌',
        '机型',
        'IMEI',
        '关联出库单',
        '状态',
        '来源',
        '售后方式',
        '售后类型',
        '售后原因',
        '问题描述',
        '快递单号',
        '提交时间'
      ],
      ...orders.map((order) => [
        order.id,
        order.barcode || '-',
        order.brand || '-',
        order.model || '-',
        order.imei || '-',
        order.salesOrderId || '-',
        order.status,
        order.source || '-',
        order.afterSaleMethod || '-',
        order.afterSaleType || '-',
        order.reason || '-',
        order.description || '-',
        order.courierNo || '-',
        order.submittedAt || '-'
      ])
    ];
    downloadCsv('售后工单-脱敏演示.csv', rows);
    showToast(`已导出 ${orders.length} 条售后工单（合成数据）`, 'success');
  }

  function exportCurrentPage() {
    if (state.route === 'fixed-price') exportInventory();
    else if (state.route === 'sales-report') exportSales();
    else if (state.route === 'after-sales') exportAfterSales();
  }

  function saveFocusTrigger() {
    return document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }

  function mountModal(templateId, options = {}) {
    if (activeModal) closeModal({ restoreFocus: false, force: true });
    const template = document.getElementById(templateId);
    if (!template) return null;
    const trigger = saveFocusTrigger();
    dom.modalRoot.replaceChildren(document.importNode(template.content, true));
    dom.modalRoot.hidden = false;
    document.body.classList.add('modal-open');
    const dialog = dom.modalRoot.querySelector('.modal-dialog');
    activeModal = {
      templateId,
      dialog,
      trigger,
      options,
      busy: false,
      manualItemId: null
    };
    dialog.focus();
    window.requestAnimationFrame(() => {
      if (activeModal && activeModal.dialog && !activeModal.dialog.contains(document.activeElement)) {
        activeModal.dialog.focus();
      }
    });
    return dialog;
  }

  function closeModal({ restoreFocus = true, force = false } = {}) {
    if (!activeModal) return;
    if (activeModal.busy && !force) return;
    const trigger = activeModal.trigger;
    activeModal = null;
    dom.modalRoot.hidden = true;
    dom.modalRoot.replaceChildren();
    document.body.classList.remove('modal-open');
    if (restoreFocus && trigger && trigger.isConnected) {
      window.requestAnimationFrame(() => trigger.focus());
    }
  }

  function trapModalFocus(event) {
    if (!activeModal || event.key !== 'Tab') return;
    const dialog = activeModal.dialog;
    const focusable = Array.from(
      dialog.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((element) => element.getClientRects().length > 0);
    if (focusable.length === 0) {
      event.preventDefault();
      dialog.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
      event.preventDefault();
      last.focus();
    } else if (
      !event.shiftKey &&
      (document.activeElement === last || document.activeElement === dialog)
    ) {
      event.preventDefault();
      first.focus();
    }
  }

  function renderAppOrdersModal(dialog) {
    if (!dialog) return;
    const account = getCurrentAccount();
    const accountState = getAccountState(account);
    const purchaseOrders = getCurrentAccountPurchaseOrders();

    const statusPill = dialog.querySelector('#app-account-status');
    statusPill.textContent = accountState.label;
    statusPill.className = `app-status-pill ${
      accountState.tone === 'error'
        ? 'is-error'
        : accountState.tone === 'warning'
          ? 'is-warning'
          : ''
    }`;

    dialog.querySelector('#app-login-phone').textContent = maskPhone(state.currentAccountPhone);
    dialog.querySelector('#app-account-balance').textContent = account
      ? formatCurrency(account.balance)
      : '¥0.00';
    dialog.querySelector('#app-account-capability').textContent = accountState.capability;
    dialog.querySelector('#app-account-state').textContent = accountState.accountState;
    dialog.querySelector('#app-order-count').textContent = `${purchaseOrders.length} 笔`;

    const list = dialog.querySelector('#app-order-list');
    if (purchaseOrders.length === 0) {
      list.innerHTML = `
        <div class="app-orders-empty">
          <span class="app-orders-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
              <path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2v-17Z" />
              <path d="M9 8h6M9 12h4" />
            </svg>
          </span>
          <strong>暂无采购订单</strong>
          <p>当前登录手机号 ${escapeHtml(
            maskPhone(state.currentAccountPhone)
          )} 暂无采购订单。使用闪回有品账户支付成功后，对应采购订单会显示在这里。</p>
        </div>
      `;
      return;
    }

    list.innerHTML = purchaseOrders
      .map(
        (purchaseOrder) => `
          <article class="app-order-card" data-purchase-id="${escapeHtml(purchaseOrder.id)}">
            <div class="app-order-head">
              <div>
                <span>采购订单号</span>
                <strong>${escapeHtml(purchaseOrder.id)}</strong>
              </div>
              <span class="status-badge status-paid">${escapeHtml(purchaseOrder.status)}</span>
            </div>
            <div class="app-order-product">
              <strong>${escapeHtml(purchaseOrder.brand)} ${escapeHtml(purchaseOrder.model)}</strong>
              <span>IMEI ${escapeHtml(purchaseOrder.imei)}</span>
            </div>
            <dl class="app-order-details">
              <div>
                <dt>支付金额</dt>
                <dd class="is-price">${formatCurrency(purchaseOrder.price)}</dd>
              </div>
              <div>
                <dt>对应销售出库单</dt>
                <dd>${escapeHtml(purchaseOrder.salesOrderId)}</dd>
              </div>
              <div>
                <dt>支付方式</dt>
                <dd>${escapeHtml(purchaseOrder.paymentMethod)}</dd>
              </div>
              <div>
                <dt>交易流水号</dt>
                <dd>${escapeHtml(purchaseOrder.transactionNo)}</dd>
              </div>
              <div>
                <dt>支付账户</dt>
                <dd>${escapeHtml(maskPhone(purchaseOrder.accountPhone))}</dd>
              </div>
              <div>
                <dt>支付时间</dt>
                <dd>${escapeHtml(purchaseOrder.paidAt)}</dd>
              </div>
              <div class="is-wide">
                <dt>收货单位</dt>
                <dd>${escapeHtml(purchaseOrder.unit)}</dd>
              </div>
              <div class="is-wide">
                <dt>收货地址</dt>
                <dd>${escapeHtml(purchaseOrder.address || '未填写具体地址')}</dd>
              </div>
            </dl>
          </article>
        `
      )
      .join('');
  }

  function openAppOrdersModal() {
    const dialog = mountModal('app-orders-template');
    if (!dialog) return;
    renderAppOrdersModal(dialog);
    dialog.querySelector('#app-orders-close-btn').addEventListener('click', () => closeModal());
  }

  function setAfterSalesFieldError(dialog, field, message) {
    const errorEl = dialog.querySelector(`[data-after-sales-error="${field}"]`);
    if (errorEl) errorEl.textContent = message;
    const input = dialog.querySelector(`[data-after-sales-field="${field}"]`);
    if (input) input.setAttribute('aria-invalid', 'true');
  }

  function clearAfterSalesFieldError(dialog, field) {
    const errorEl = dialog.querySelector(`[data-after-sales-error="${field}"]`);
    if (errorEl) errorEl.textContent = '';
    const input = dialog.querySelector(`[data-after-sales-field="${field}"]`);
    if (input) input.removeAttribute('aria-invalid');
  }

  function readAfterSalesForm(dialog) {
    const getValue = (field) => {
      const input = dialog.querySelector(`[data-after-sales-field="${field}"]`);
      return input ? String(input.value || '').trim() : '';
    };
    return {
      type: getValue('type'),
      reason: getValue('reason'),
      description: getValue('description'),
      courierNo: getValue('courierNo')
    };
  }

  function openAfterSalesModal(orderId) {
    const order = findSalesOrder(orderId);
    if (!order || order.status !== '已出库') {
      showToast('仅已出库订单可发起售后', 'warning');
      return;
    }

    const dialog = mountModal('after-sales-modal-template', { orderId });
    if (!dialog) return;
    const product = getOrderProductInfo(order);
    const modalNote = dialog.querySelector('#after-sales-modal-note');
    const barcodeInput = dialog.querySelector('#after-sales-barcode');
    const uploadLabel = dialog.querySelector('#after-sales-upload-label');
    const form = dialog.querySelector('#after-sales-form');

    modalNote.textContent = `关联出库单 ${order.id} · 收货单位：${order.unit || '-'}`;
    dialog.querySelector('#after-sales-product-barcode').textContent = product.barcode;
    dialog.querySelector('#after-sales-product-model').textContent =
      `${product.brand} · ${product.model}`;
    dialog.querySelector('#after-sales-product-imei').textContent = product.imei;
    dialog.querySelector('#after-sales-order-id').textContent = order.id;
    dialog.querySelector('#after-sales-order-amount').textContent = formatCurrency(
      product.price
    );
    barcodeInput.value = product.barcode;

    const resetAfterSalesForm = () => {
      ['type', 'reason', 'description', 'courierNo'].forEach((field) => {
        const input = dialog.querySelector(`[data-after-sales-field="${field}"]`);
        if (input) input.value = '';
        clearAfterSalesFieldError(dialog, field);
      });
      uploadLabel.textContent = 'Upload';
      const typeSelect = dialog.querySelector('#after-sales-type');
      if (typeSelect) typeSelect.focus();
    };

    dialog.querySelector('#after-sales-reset-btn').addEventListener('click', resetAfterSalesForm);
    dialog.querySelector('#after-sales-upload-btn').addEventListener('click', () => {
      uploadLabel.textContent = '已选择 1 项（演示）';
      showToast('售后凭证上传为静态演示，不保存真实文件', 'info');
    });

    form.addEventListener('input', (event) => {
      const field = event.target.closest('[data-after-sales-field]');
      if (field) clearAfterSalesFieldError(dialog, field.dataset.afterSalesField);
    });
    form.addEventListener('change', (event) => {
      const field = event.target.closest('[data-after-sales-field]');
      if (field) clearAfterSalesFieldError(dialog, field.dataset.afterSalesField);
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const draft = readAfterSalesForm(dialog);
      const errors = {};
      if (!draft.type) errors.type = '请选择售后类型';
      if (!draft.reason) errors.reason = '请选择售后原因';
      if (!draft.description) errors.description = '请输入问题描述';
      if (!draft.courierNo) {
        errors.courierNo = '请输入快递单号';
      } else if (!isValidCourierNumber(draft.courierNo)) {
        errors.courierNo = '请输入 6-30 位字母、数字或短横线组成的快递单号';
      }

      const fieldOrder = ['type', 'reason', 'description', 'courierNo'];
      fieldOrder.forEach((field) => {
        if (errors[field]) setAfterSalesFieldError(dialog, field, errors[field]);
        else clearAfterSalesFieldError(dialog, field);
      });

      const firstInvalid = fieldOrder.find((field) => errors[field]);
      if (firstInvalid) {
        const input = dialog.querySelector(`[data-after-sales-field="${firstInvalid}"]`);
        if (input) input.focus();
        showToast('请补全或修正售后信息', 'warning');
        return;
      }

      const id = nextAfterSalesNumber();
      const submittedAt = formatNow();
      const workOrder = {
        id,
        salesOrderId: order.id,
        barcode: product.barcode,
        brand: product.brand,
        model: product.model,
        imei: product.imei,
        customer: order.customer,
        phone: order.phone,
        unit: order.unit,
        status: '待检测审核',
        source: '闪回有品售后',
        afterSaleMethod: draft.type,
        afterSaleType: draft.reason,
        reason: draft.description,
        description: draft.description,
        courierNo: draft.courierNo,
        submittedAt,
        logs: [
          {
            time: submittedAt,
            operator: '售后专员 A（演示）',
            newStatus: '待检测审核',
            oldStatus: '-',
            remark: `您的售后申请已提交检测审核，快递单号：${draft.courierNo}，24h内出结果`,
            reason: draft.description
          }
        ]
      };
      state.afterSalesOrders.unshift(workOrder);
      state.highlightedAfterSalesIds.add(id);
      closeModal({ restoreFocus: false, force: true });
      goToRoute('after-sales');
      showToast(`售后工单 ${id} 已提交，快递单号已记录到操作日志`, 'success', {
        label: '查看日志',
        onClick: () => openAfterSalesLogModal(id)
      });
    });
  }

  function openAfterSalesLogModal(orderId) {
    const workOrder = findAfterSalesOrder(orderId);
    if (!workOrder) {
      showToast('未找到对应售后工单', 'error');
      return;
    }
    const dialog = mountModal('after-sales-log-template', { afterSalesId: orderId });
    if (!dialog) return;
    const logs = Array.isArray(workOrder.logs) ? workOrder.logs : [];

    dialog.querySelector('#after-sales-log-context').textContent =
      `工单 ${workOrder.id} · 条码 ${workOrder.barcode || '-'} · 关联出库单 ${
        workOrder.salesOrderId || '-'
      }`;
    dialog.querySelector('#after-sales-log-hint').textContent = `共 ${logs.length} 条操作记录`;
    const body = dialog.querySelector('#after-sales-log-body');
    if (logs.length === 0) {
      body.innerHTML = `
        <tr class="is-empty-row">
          <td colspan="6">暂无操作日志</td>
        </tr>
      `;
    } else {
      body.innerHTML = logs
        .map(
          (log) => `
            <tr>
              <td class="date-cell">${escapeHtml(log.time || '-')}</td>
              <td>${escapeHtml(log.operator || '-')}</td>
              <td>${escapeHtml(log.newStatus || '-')}</td>
              <td>${escapeHtml(log.oldStatus || '-')}</td>
              <td class="cell-wrap after-sales-log-remark">${escapeHtml(log.remark || '-')}</td>
              <td class="cell-wrap">${escapeHtml(log.reason || '-')}</td>
            </tr>
          `
        )
        .join('');
    }
    dialog.querySelector('#after-sales-log-close-btn').addEventListener('click', () => closeModal());
  }

  function openAfterSalesDetailModal(orderId) {
    const workOrder = findAfterSalesOrder(orderId);
    if (!workOrder) {
      showToast('未找到对应售后工单', 'error');
      return;
    }
    const dialog = mountModal('after-sales-detail-template', { afterSalesId: orderId });
    if (!dialog) return;
    const status = dialog.querySelector('#after-sales-detail-status');
    status.textContent = workOrder.status;
    status.className = `status-badge ${getAfterSalesStatusClass(workOrder.status)}`;
    dialog.querySelector('#after-sales-detail-context').textContent =
      `工单 ${workOrder.id} · 提交时间 ${workOrder.submittedAt || '-'}`;

    const fields = [
      ['条码', workOrder.barcode || '-'],
      ['品牌 / 机型', `${workOrder.brand || '一口价商品'} · ${workOrder.model || '-'}`],
      ['IMEI', workOrder.imei || '-'],
      ['关联出库单', workOrder.salesOrderId || '-'],
      ['售后方式', workOrder.afterSaleMethod || '-'],
      ['售后类型', workOrder.afterSaleType || '-'],
      ['快递单号', workOrder.courierNo || '-'],
      ['来源', workOrder.source || '-'],
      ['售后原因', workOrder.reason || '-'],
      ['问题描述', workOrder.description || '-']
    ];
    dialog.querySelector('#after-sales-detail-body').innerHTML = fields
      .map(
        ([label, value], index) => `
          <div class="${index >= 8 ? 'is-wide' : ''}">
            <span>${escapeHtml(label)}</span>
            <strong>${escapeHtml(value)}</strong>
          </div>
        `
      )
      .join('');
    dialog.querySelector('#after-sales-detail-close-btn').addEventListener('click', () => closeModal());
  }

  function handleAfterSalesTableClick(event) {
    const button = event.target.closest('[data-after-sales-action]');
    if (!button) return;
    const orderId = button.dataset.id;
    if (button.dataset.afterSalesAction === 'log') {
      openAfterSalesLogModal(orderId);
    } else {
      openAfterSalesDetailModal(orderId);
    }
  }

  function openBatchSummaryModal() {
    const selectedItems = getSelectedInventoryItems();
    if (selectedItems.length === 0) {
      showToast('请先勾选可下单的一口价商品', 'warning');
      return;
    }
    const dialog = mountModal('batch-summary-template', { selectedItems });
    if (!dialog) return;
    const total = selectedItems.reduce((sum, item) => sum + item.fixedPrice, 0);
    dialog.querySelector('#batch-summary-subtitle').textContent = `已选择 ${
      selectedItems.length
    } 件商品，核对无误后将生成 ${selectedItems.length} 张销售出库单。`;
    dialog.querySelector('#batch-summary-count').textContent = String(selectedItems.length);
    dialog.querySelector('#batch-summary-quantity').textContent = `${selectedItems.length} 件`;
    dialog.querySelector('#batch-summary-total').textContent = formatCurrency(total);
    const batchUnitSelect = dialog.querySelector('#batch-outbound-unit');
    const batchUnitError = dialog.querySelector('#batch-outbound-unit-error');
    const batchAddressValue = dialog.querySelector('#batch-outbound-address-value');
    const defaultUnit = OUTBOUND_UNITS.includes(selectedItems[0].unit) ? selectedItems[0].unit : '';
    batchUnitSelect.value = defaultUnit;
    batchUnitError.textContent = '';
    batchUnitSelect.removeAttribute('aria-invalid');
    const syncBatchUnitAddress = () => {
      const selectedAddress = getUnitAddress(batchUnitSelect.value);
      batchAddressValue.textContent = selectedAddress
        ? selectedAddress.full
        : '请选择收货单位后展示具体地址';
      batchAddressValue.classList.toggle('is-empty', !selectedAddress);
    };
    syncBatchUnitAddress();
    batchUnitSelect.addEventListener('change', () => {
      batchUnitError.textContent = '';
      batchUnitSelect.removeAttribute('aria-invalid');
      syncBatchUnitAddress();
    });
    const modalTable = dialog.querySelector('.batch-summary-table');
    modalTable.classList.toggle('is-compact-mobile', selectedItems.length >= 2);
    dialog.querySelector('#batch-summary-body').innerHTML = selectedItems
      .map(
        (item) => `
          <tr>
            <td class="barcode-cell">${escapeHtml(item.barcode)}</td>
            <td>
              <strong>${escapeHtml(item.brand)}</strong><span class="modal-muted"> · ${escapeHtml(
                item.model
              )}</span>
            </td>
            <td class="imei-cell">${escapeHtml(item.imei)}</td>
            <td class="unit-cell">${escapeHtml(item.unit)}</td>
            <td class="num-cell price-cell">${formatCurrency(item.fixedPrice)}</td>
          </tr>
        `
      )
      .join('');

    dialog.querySelector('#batch-cancel-btn').addEventListener('click', () => closeModal());
    dialog.querySelector('#batch-go-pay-btn').addEventListener('click', () => {
      const unit = batchUnitSelect.value;
      if (!unit) {
        batchUnitError.textContent = '请选择收货单位';
        batchUnitSelect.setAttribute('aria-invalid', 'true');
        batchUnitSelect.focus();
        return;
      }
      handleBatchGoPay(selectedItems, unit);
    });
  }

  function handleBatchGoPay(items, outboundUnit) {
    const invalid = items.find((item) => item.locked);
    if (invalid) {
      state.selectedIds.delete(invalid.id);
      closeModal({ restoreFocus: false });
      renderInventory();
      showToast(`商品 ${invalid.barcode} 已被占用，请重新选择`, 'warning');
      return;
    }

    const batchId = nextBatchId();
    const createdAt = formatNow();
    const unitAddress = getUnitAddress(outboundUnit) || {
      province: '广东省',
      city: '深圳市',
      district: '龙华区',
      address: DEFAULT_ADDRESS
    };
    const newOrders = items.map((item) => {
      const id = nextOrderNumber();
      item.locked = true;
      item.orderState = 'pending';
      item.linkedOrderId = id;
      item.lockNote = '已生成待付款出库单';
      return {
        id,
        customer: '零售客户（演示）',
        phone: '13800000000',
        unit: outboundUnit,
        quantity: 1,
        status: '待付款',
        price: item.fixedPrice,
        transactionNo: '-',
        createdAt,
        salesperson: SALESPEOPLE[0],
        outboundPerson: '-',
        remark: `一口价批量下单（${items.length} 件）`,
        paymentMethod: '',
        batchId,
        inventoryIds: [item.id],
        barcode: item.barcode,
        brand: item.brand,
        model: item.model,
        imei: item.imei,
        purchaseOrderNo: null,
        accountPhone: null,
        paidAt: null,
        province: unitAddress.province,
        city: unitAddress.city,
        district: unitAddress.district,
        address: unitAddress.address
      };
    });

    state.salesOrders.unshift(...newOrders);
    newOrders.forEach((order) => state.highlightedOrderIds.add(order.id));
    state.lastBatchId = batchId;
    state.batchDismissed = false;
    state.selectedIds.clear();
    closeModal({ restoreFocus: false, force: true });
    goToRoute('sales-report');
    window.requestAnimationFrame(() => {
      openOutboundModal({
        mode: 'pay',
        orderIds: newOrders.map((order) => order.id),
        source: 'batch',
        defaultPaymentMethod: '闪回有品账户'
      });
    });
  }

  function populateCityOptions(dialog, province, preferredCity = '', preferredDistrict = '') {
    const citySelect = dialog.querySelector('#outbound-city');
    const districtSelect = dialog.querySelector('#outbound-district');
    const cities = province && REGIONS[province] ? Object.keys(REGIONS[province]) : [];
    citySelect.innerHTML =
      '<option value="">请选择</option>' +
      cities.map((city) => `<option value="${escapeHtml(city)}">${escapeHtml(city)}</option>`).join('');
    const city = cities.includes(preferredCity) ? preferredCity : '';
    citySelect.value = city;
    populateDistrictOptions(dialog, province, city, preferredDistrict);
  }

  function populateDistrictOptions(dialog, province, city, preferredDistrict = '') {
    const districtSelect = dialog.querySelector('#outbound-district');
    const districts =
      province && city && REGIONS[province] && REGIONS[province][city]
        ? REGIONS[province][city]
        : [];
    districtSelect.innerHTML =
      '<option value="">请选择</option>' +
      districts
        .map((district) => `<option value="${escapeHtml(district)}">${escapeHtml(district)}</option>`)
        .join('');
    districtSelect.value = districts.includes(preferredDistrict) ? preferredDistrict : '';
  }

  function populateRegionControls(dialog, province, city, district) {
    const provinceSelect = dialog.querySelector('#outbound-province');
    const provinces = Object.keys(REGIONS);
    provinceSelect.innerHTML =
      '<option value="">请选择</option>' +
      provinces
        .map((name) => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`)
        .join('');
    const selectedProvince = REGIONS[province] ? province : '';
    provinceSelect.value = selectedProvince;
    populateCityOptions(dialog, selectedProvince, city, district);
  }

  function applyUnitAddressToForm(dialog, unit) {
    const selectedAddress = getUnitAddress(unit);
    if (!selectedAddress) return;
    populateRegionControls(
      dialog,
      selectedAddress.province,
      selectedAddress.city,
      selectedAddress.district
    );
    dialog.querySelector('#outbound-address').value = selectedAddress.address;
  }

  function setOutboundUnitAddressDisplay(dialog, addressText) {
    const target = dialog.querySelector('#outbound-unit-address');
    if (!target) return;
    target.textContent = addressText || '请选择收货单位后展示具体地址';
    target.classList.toggle('is-empty', !addressText);
  }

  function renderOutboundProductItems(dialog, items, emptyText, options = {}) {
    const container = dialog.querySelector('#outbound-products');
    if (!items.length) {
      container.innerHTML = `<div class="modal-tip">${escapeHtml(emptyText)}</div>`;
      return;
    }
    const afterSalesOrder = options.afterSalesOrder || null;
    container.innerHTML = items
      .map(
        (item) => `
          <div class="outbound-product-row ${afterSalesOrder ? 'has-action' : ''}">
            <div class="outbound-product-main">
              <strong>${escapeHtml(item.brand)} · ${escapeHtml(item.model)}</strong>
              <span>${escapeHtml(item.barcode)}</span>
            </div>
            <span class="outbound-product-imei">IMEI ${escapeHtml(item.imei)}</span>
            <span class="outbound-product-unit">${escapeHtml(item.unit)}</span>
            <span class="outbound-product-price">${formatCurrency(item.fixedPrice)}</span>
            ${
              afterSalesOrder
                ? `<button
                    class="link-btn outbound-product-action"
                    type="button"
                    data-after-sales-order-id="${escapeHtml(afterSalesOrder.id)}"
                  >
                    售后
                  </button>`
                : ''
            }
          </div>
        `
      )
      .join('');
  }

  function setOutboundTotal(dialog, amount) {
    dialog.querySelector('#outbound-total').textContent = formatMoney(amount);
  }

  function getOutboundProductsTotal(orders) {
    return orders.reduce((sum, order) => sum + (Number(order.price) || 0), 0);
  }

  function updatePaymentAccountPanel(
    dialog,
    { mode = 'pay', order = null, amount = 0, error = null } = {}
  ) {
    const note = dialog.querySelector('#payment-account-note');
    const paymentSelect = dialog.querySelector('#outbound-payment-method');
    if (!note || !paymentSelect) return;

    if (!paymentSelect.value || paymentSelect.value !== '闪回有品账户') {
      note.hidden = true;
      note.classList.remove('is-warning', 'is-error');
      return;
    }

    const statusEl = note.querySelector('#payment-account-status');
    const phoneLabel = note.querySelector('#payment-account-phone-label');
    const balanceLabel = note.querySelector('#payment-account-balance-label');
    const neededLabel = note.querySelector('#payment-account-needed-label');
    const phoneEl = note.querySelector('#payment-login-phone');
    const balanceEl = note.querySelector('#payment-account-balance');
    const neededEl = note.querySelector('#payment-account-needed');
    const messageEl = note.querySelector('#payment-account-message');
    const account = getCurrentAccount();

    note.hidden = false;
    note.classList.remove('is-warning', 'is-error');

    if (mode === 'view' && order) {
      const paidAccountPhone = order.accountPhone || '';
      statusEl.textContent = '支付成功';
      statusEl.className = 'account-state-badge';
      phoneLabel.textContent = '支付账户';
      balanceLabel.textContent = '支付金额';
      neededLabel.textContent = '交易流水';
      phoneEl.textContent = paidAccountPhone ? maskPhone(paidAccountPhone) : '-';
      balanceEl.textContent = formatCurrency(order.price || 0);
      neededEl.textContent = order.transactionNo || '-';
      messageEl.textContent = order.purchaseOrderNo
        ? `对应采购订单 ${order.purchaseOrderNo} 可在闪回有品 App 查看。`
        : '该出库单已通过闪回有品账户完成支付。';
      return;
    }

    const result = error || validateFlashbackPayment(account, amount);
    const severity = error ? 'error' : result.tone;
    phoneLabel.textContent = '登录手机号';
    balanceLabel.textContent = '账户可用余额';
    neededLabel.textContent = '本单需支付';
    phoneEl.textContent = maskPhone(state.currentAccountPhone);
    balanceEl.textContent = account ? formatCurrency(account.balance) : '-';
    neededEl.textContent = formatCurrency(amount);
    statusEl.textContent = result.label;
    statusEl.className = 'account-state-badge';
    note.classList.toggle('is-warning', severity === 'warning');
    note.classList.toggle('is-error', severity === 'error');
    note.dataset.accountState = result.code;
    messageEl.textContent = result.message;
  }

  function showPaymentAccountError(dialog, result, amount) {
    updatePaymentAccountPanel(dialog, {
      mode: 'pay',
      amount,
      error: { ...result, tone: 'error' }
    });
    const paymentSelect = dialog.querySelector('#outbound-payment-method');
    if (paymentSelect) {
      paymentSelect.setAttribute('aria-invalid', 'true');
      paymentSelect.focus();
    }
    showToast(result.message, 'error');
    const note = dialog.querySelector('#payment-account-note');
    if (note) {
      note.setAttribute(
        'aria-label',
        `闪回有品账户校验失败：${maskPhone(
          state.currentAccountPhone
        )}，${result.message}`
      );
    }
  }

  function openOutboundModal({ mode, orderIds = [], source = 'row', defaultPaymentMethod = '' }) {
    const orders = orderIds.map(findSalesOrder).filter(Boolean);
    if ((mode === 'pay' || mode === 'view') && orders.length === 0) {
      showToast('未找到对应出库单', 'error');
      return;
    }

    const dialog = mountModal('outbound-modal-template', {
      mode,
      orderIds,
      source,
      defaultPaymentMethod
    });
    if (!dialog) return;

    const titleEl = dialog.querySelector('#outbound-modal-title');
    const noteEl = dialog.querySelector('#outbound-modal-note');
    const statusBadge = dialog.querySelector('#outbound-status-badge');
    const orderNumberInput = dialog.querySelector('#outbound-number');
    const productSection = dialog.querySelector('#outbound-product-section');
    const productPickerWrap = dialog.querySelector('#manual-product-picker-wrap');
    const productPicker = dialog.querySelector('#manual-product-select');
    const productsCount = dialog.querySelector('#outbound-products-count');
    const outboundUnitSelect = dialog.querySelector('#outbound-unit');
    const cancelConfirmBox = dialog.querySelector('#cancel-confirm-box');
    const cancelOrderBtn = dialog.querySelector('#outbound-cancel-order-btn');
    const saveBtn = dialog.querySelector('#outbound-save-btn');
    const payBtn = dialog.querySelector('#outbound-pay-btn');
    const viewCloseBtn = dialog.querySelector('#outbound-view-close-btn');
    const modeHint = dialog.querySelector('#outbound-mode-hint');

    const baseOrder = orders[0] || null;
    const isBatch = orders.length > 1;

    if (mode === 'view') {
      titleEl.textContent = '查看出库单';
      noteEl.textContent = `出库单 ${baseOrder.id} · 当前状态：${baseOrder.status}`;
      statusBadge.hidden = false;
      statusBadge.textContent = baseOrder.status;
      statusBadge.className = `status-badge ${
        baseOrder.status === '待付款'
          ? 'status-pending'
          : baseOrder.status === '已出库'
            ? 'status-paid'
            : 'status-canceled'
      }`;
      orderNumberInput.value = baseOrder.id;
    } else if (mode === 'manual') {
      titleEl.textContent = '新建';
      noteEl.textContent = '从一口价商品新建销售出库单，已填充合成脱敏演示数据。';
      statusBadge.hidden = true;
      orderNumberInput.value = peekOrderNumber();
    } else {
      titleEl.textContent = '新建';
      statusBadge.hidden = false;
      statusBadge.textContent = '待付款';
      statusBadge.className = 'status-badge status-pending';
      if (isBatch) {
        noteEl.textContent = `批量下单已生成 ${orders.length} 张出库单，确认收款信息后完成付款。`;
        orderNumberInput.value = `${baseOrder.id} 等 ${orders.length} 张`;
      } else {
        noteEl.textContent = '请确认出库单信息并选择收款方式。';
        orderNumberInput.value = baseOrder.id;
      }
    }

    const linkedItems =
      mode === 'manual'
        ? []
        : orders.flatMap((order) => getOrderProductsForModal(order));

    if (mode === 'manual') {
      const availableItems = state.inventory.filter((item) => !item.locked);
      productSection.hidden = false;
      productPickerWrap.hidden = false;
      productsCount.textContent = availableItems.length > 0 ? '选择 1 件商品' : '暂无可售库存';
      productPicker.innerHTML =
        availableItems.length > 0
          ? availableItems
              .map(
                (item) =>
                  `<option value="${escapeHtml(item.id)}">${escapeHtml(item.barcode)} · ${escapeHtml(
                    item.brand
                  )} ${escapeHtml(item.model)} · ${formatCurrency(item.fixedPrice)}</option>`
              )
              .join('')
          : '<option value="">暂无可下单的一口价商品</option>';
      activeModal.manualItemId = availableItems[0] ? availableItems[0].id : null;
      if (availableItems[0]) {
        productPicker.value = availableItems[0].id;
        renderOutboundProductItems(dialog, [availableItems[0]], '');
      } else {
        renderOutboundProductItems(
          dialog,
          [],
          '当前没有可下单的一口价库存，请先在库存列表释放或补充商品。'
        );
      }
    } else if (linkedItems.length > 0) {
      productSection.hidden = false;
      productPickerWrap.hidden = true;
      productsCount.textContent =
        mode === 'view' && !isBatch
          ? '1 件商品'
          : `共 ${linkedItems.length} 件商品`;
      renderOutboundProductItems(dialog, linkedItems, '', {
        afterSalesOrder:
          mode === 'view' && baseOrder && baseOrder.status === '已出库' ? baseOrder : null
      });
    } else {
      productSection.hidden = true;
    }

    dialog.querySelector('#outbound-products').addEventListener('click', (event) => {
      const button = event.target.closest('[data-after-sales-order-id]');
      if (!button) return;
      const targetOrderId = button.dataset.afterSalesOrderId;
      closeModal({ restoreFocus: false, force: true });
      window.requestAnimationFrame(() => openAfterSalesModal(targetOrderId));
    });

    const sourceOrder =
      baseOrder ||
      {
        unit: '',
        customer: '',
        phone: '',
        province: '',
        city: '',
        district: '',
        address: '',
        salesperson: '',
        paymentMethod: '',
        remark: ''
      };

    outboundUnitSelect.value =
      mode === 'manual'
        ? ''
        : OUTBOUND_UNITS.includes(sourceOrder.unit)
          ? sourceOrder.unit
          : OUTBOUND_UNITS[0];
    const initialOrderAddress = getOrderAddress(sourceOrder);
    const initialUnitAddress = getUnitAddress(outboundUnitSelect.value);
    setOutboundUnitAddressDisplay(
      dialog,
      initialOrderAddress || (initialUnitAddress ? initialUnitAddress.full : '')
    );
    dialog.querySelector('#outbound-customer').value = sourceOrder.customer || '';
    dialog.querySelector('#outbound-phone').value = sourceOrder.phone || '';
    dialog.querySelector('#outbound-address').value = sourceOrder.address || '';
    dialog.querySelector('#outbound-salesperson').value =
      mode === 'manual'
        ? ''
        : SALESPEOPLE.includes(sourceOrder.salesperson)
          ? sourceOrder.salesperson
          : SALESPEOPLE[0];
    dialog.querySelector('#outbound-remark').value = sourceOrder.remark || '';
    populateRegionControls(
      dialog,
      sourceOrder.province || '',
      sourceOrder.city || '',
      sourceOrder.district || ''
    );

    const paymentSelect = dialog.querySelector('#outbound-payment-method');
    let initialPayment = '';
    if (mode === 'view') initialPayment = sourceOrder.paymentMethod || '';
    else if (mode === 'pay') {
      initialPayment = sourceOrder.paymentMethod || defaultPaymentMethod || '闪回有品账户';
    } else {
      initialPayment = '';
    }
    paymentSelect.value = initialPayment;

    let displayTotal = 0;
    if (mode === 'manual') {
      const selectedManualItem = activeModal.manualItemId
        ? findInventoryItem(activeModal.manualItemId)
        : null;
      displayTotal = selectedManualItem ? selectedManualItem.fixedPrice : 0;
    } else {
      displayTotal =
        linkedItems.length > 0
          ? linkedItems.reduce((sum, item) => sum + item.fixedPrice, 0)
          : getOutboundProductsTotal(orders);
    }
    setOutboundTotal(dialog, displayTotal);
    updatePaymentAccountPanel(dialog, {
      mode,
      order: baseOrder,
      amount: displayTotal
    });

    if (mode === 'view') {
      cancelOrderBtn.hidden = true;
      saveBtn.hidden = true;
      payBtn.hidden = true;
      viewCloseBtn.hidden = false;
      modeHint.textContent = `收款方式：${baseOrder.paymentMethod || '-'} · 交易流水：${
        baseOrder.transactionNo || '-'
      }${baseOrder.purchaseOrderNo ? ` · 采购订单：${baseOrder.purchaseOrderNo}` : ''}`;
      dialog.querySelectorAll('[data-field], #outbound-number').forEach((field) => {
        field.disabled = true;
      });
      viewCloseBtn.addEventListener('click', () => closeModal());
      return;
    }

    cancelOrderBtn.hidden = false;
    saveBtn.hidden = false;
    payBtn.hidden = false;
    viewCloseBtn.hidden = true;
    if (mode === 'manual') {
      cancelOrderBtn.disabled = true;
      cancelOrderBtn.title = '尚未创建订单';
      modeHint.textContent = '创建订单后生成待付款出库单；付款出库直接完成模拟支付。';
      if (!activeModal.manualItemId) {
        saveBtn.disabled = true;
        payBtn.disabled = true;
      }
    } else {
      modeHint.textContent = isBatch
        ? '撤销订单会同步解锁对应一口价库存'
        : '撤销订单后会同步解锁对应一口价库存';
    }

    productPicker.addEventListener('change', () => {
      if (!activeModal || activeModal.options.mode !== 'manual') return;
      activeModal.manualItemId = productPicker.value || null;
      const item = activeModal.manualItemId ? findInventoryItem(activeModal.manualItemId) : null;
      renderOutboundProductItems(
        dialog,
        item ? [item] : [],
        '请选择一件可下单的一口价商品。'
      );
      const nextTotal = item ? item.fixedPrice : 0;
      setOutboundTotal(dialog, nextTotal);
      updatePaymentAccountPanel(dialog, { mode: 'manual', amount: nextTotal });
      clearFieldError(dialog, 'product');
    });

    dialog.querySelector('#outbound-province').addEventListener('change', (event) => {
      clearFieldError(dialog, 'province');
      populateCityOptions(dialog, event.target.value);
      clearFieldError(dialog, 'city');
      clearFieldError(dialog, 'district');
    });

    dialog.querySelector('#outbound-city').addEventListener('change', (event) => {
      clearFieldError(dialog, 'city');
      const province = dialog.querySelector('#outbound-province').value;
      populateDistrictOptions(dialog, province, event.target.value);
      clearFieldError(dialog, 'district');
    });

    dialog.querySelector('#outbound-form').addEventListener('submit', (event) => {
      event.preventDefault();
    });

    dialog.querySelector('#outbound-form').addEventListener('input', (event) => {
      const field = event.target.closest('[data-field]');
      if (field) clearFieldError(dialog, field.dataset.field);
    });

    dialog.querySelector('#outbound-form').addEventListener('change', (event) => {
      const field = event.target.closest('[data-field]');
      if (field) clearFieldError(dialog, field.dataset.field);
      if (event.target.id === 'outbound-unit') {
        const selectedAddress = getUnitAddress(event.target.value);
        setOutboundUnitAddressDisplay(dialog, selectedAddress ? selectedAddress.full : '');
        if (selectedAddress) applyUnitAddressToForm(dialog, event.target.value);
      }
      if (event.target.id === 'outbound-payment-method') {
        paymentSelect.removeAttribute('aria-invalid');
        const paymentAccountNote = dialog.querySelector('#payment-account-note');
        if (paymentAccountNote) paymentAccountNote.removeAttribute('aria-label');
        const currentItem =
          mode === 'manual' && activeModal && activeModal.manualItemId
            ? findInventoryItem(activeModal.manualItemId)
            : null;
        const currentAmount =
          mode === 'manual' ? (currentItem ? currentItem.fixedPrice : 0) : displayTotal;
        updatePaymentAccountPanel(dialog, {
          mode: mode === 'view' ? 'view' : mode,
          order: baseOrder,
          amount: currentAmount
        });
      }
    });

    cancelOrderBtn.addEventListener('click', () => {
      if (mode === 'manual') return;
      cancelConfirmBox.hidden = false;
      cancelOrderBtn.disabled = true;
      saveBtn.disabled = true;
      payBtn.disabled = true;
      dialog.querySelector('#cancel-confirm-text').textContent = isBatch
        ? `确认撤销本批 ${orders.length} 张出库单？撤销后不可恢复，对应一口价库存将自动解锁。`
        : '确认撤销这张出库单？撤销后不可恢复，对应一口价库存将自动解锁。';
      dialog.querySelector('#cancel-confirm-back').focus();
    });

    dialog.querySelector('#cancel-confirm-back').addEventListener('click', () => {
      cancelConfirmBox.hidden = true;
      cancelOrderBtn.disabled = false;
      saveBtn.disabled = false;
      payBtn.disabled = false;
      cancelOrderBtn.focus();
    });

    dialog.querySelector('#cancel-confirm-submit').addEventListener('click', () => {
      cancelOrders(orders.map((order) => order.id));
    });

    saveBtn.addEventListener('click', () => {
      const draft = validateOutboundForm(dialog, mode === 'manual');
      if (!draft) return;
      if (mode === 'manual') {
        const ordersCreated = createManualOrders(draft, false);
        if (!ordersCreated) return;
        closeModal({ restoreFocus: false, force: true });
        goToRoute('sales-report');
        showToast(`已创建 1 张待付款出库单 ${ordersCreated[0].id}`, 'success');
        return;
      }
      orders.forEach((order) => applyDraftToOrder(order, draft));
      closeModal({ restoreFocus: false, force: true });
      renderSales();
      showToast(`已保存 ${orders.length} 张待付款出库单`, 'success');
    });

    payBtn.addEventListener('click', () => {
      const draft = validateOutboundForm(dialog, mode === 'manual');
      if (!draft) return;
      let selectedItem = null;
      if (mode === 'manual') {
        selectedItem = activeModal.manualItemId
          ? findInventoryItem(activeModal.manualItemId)
          : null;
        if (!selectedItem || selectedItem.locked) {
          showToast('所选商品已被占用，请重新选择', 'warning');
          return;
        }
      }

      if (mode !== 'manual' && orders.some((order) => order.status !== '待付款')) {
        showToast('部分出库单状态已变化，请重新打开付款弹窗', 'warning');
        return;
      }

      const total =
        mode === 'manual'
          ? Number(selectedItem ? selectedItem.fixedPrice : 0)
          : orders.reduce((sum, order) => sum + (Number(order.price) || 0), 0);
      const isFlashbackPayment = draft.paymentMethod === '闪回有品账户';
      if (isFlashbackPayment) {
        const account = getCurrentAccount();
        const accountCheck = validateFlashbackPayment(account, total);
        if (!accountCheck.ok) {
          showPaymentAccountError(dialog, accountCheck, total);
          return;
        }
      }

      setModalBusy(dialog, true);
      window.setTimeout(() => {
        let flashbackAccount = null;
        if (isFlashbackPayment) {
          flashbackAccount = getCurrentAccount();
          const latestAccountCheck = validateFlashbackPayment(flashbackAccount, total);
          if (!latestAccountCheck.ok) {
            setModalBusy(dialog, false);
            showPaymentAccountError(dialog, latestAccountCheck, total);
            return;
          }
        }

        if (mode === 'manual') {
          const createdOrders = createManualOrders(draft, true);
          if (!createdOrders) {
            setModalBusy(dialog, false);
            return;
          }
          if (flashbackAccount) {
            flashbackAccount.balance =
              Math.round((flashbackAccount.balance - total) * 100) / 100;
            createPurchaseOrders(createdOrders, {
              accountPhone: flashbackAccount.phone
            });
            renderAccountControls();
          }
          closeModal({ restoreFocus: false, force: true });
          goToRoute('sales-report');
          showToast(
            `已通过${draft.paymentMethod}支付 ${formatCurrency(
              createdOrders[0].price
            )}，出库单已生成${
              flashbackAccount ? '，可在闪回有品 App 查看对应采购订单' : ''
            }`,
            'success',
            flashbackAccount
              ? { label: '查看采购订单', onClick: openAppOrdersModal }
              : null
          );
          return;
        }

        if (orders.some((order) => order.status !== '待付款')) {
          setModalBusy(dialog, false);
          showToast('部分出库单状态已变化，请重新打开付款弹窗', 'warning');
          return;
        }
        const paidAt = formatNow();
        orders.forEach((order) => {
          applyDraftToOrder(order, draft);
          order.status = '已出库';
          order.outboundPerson = DEFAULT_OUTBOUND_PERSON;
          order.transactionNo = nextTransactionNumber(draft.paymentMethod);
          order.accountPhone = flashbackAccount ? flashbackAccount.phone : null;
          order.paidAt = paidAt;
          order.inventoryIds.forEach((inventoryId) => {
            const item = findInventoryItem(inventoryId);
            if (!item) return;
            item.locked = true;
            item.orderState = 'ordered';
            item.linkedOrderId = order.id;
            item.lockNote = '已出库';
          });
        });
        if (flashbackAccount) {
          flashbackAccount.balance =
            Math.round((flashbackAccount.balance - total) * 100) / 100;
          createPurchaseOrders(orders, {
            accountPhone: flashbackAccount.phone
          });
          renderAccountControls();
        }
        closeModal({ restoreFocus: false, force: true });
        renderSales();
        renderInventory();
        showToast(
          `已通过${draft.paymentMethod}支付 ${formatCurrency(total)}，${
            orders.length
          } 张出库单已出库${
            flashbackAccount ? '，可在闪回有品 App 查看对应采购订单' : ''
          }`,
          'success',
          flashbackAccount
            ? { label: '查看采购订单', onClick: openAppOrdersModal }
            : null
        );
      }, 420);
    });
  }

  function setModalBusy(dialog, busy) {
    if (!activeModal) return;
    activeModal.busy = busy;
    dialog.setAttribute('aria-busy', String(busy));
    const buttons = Array.from(
      dialog.querySelectorAll('.modal-footer button, .modal-close')
    );
    if (busy) {
      buttons.forEach((button) => {
        button.dataset.wasDisabled = String(button.disabled);
        button.disabled = true;
      });
      const payBtn = dialog.querySelector('#outbound-pay-btn');
      if (payBtn) {
        payBtn.dataset.originalText = payBtn.textContent;
        payBtn.textContent = '支付中…';
      }
      return;
    }
    buttons.forEach((button) => {
      button.disabled = button.dataset.wasDisabled === 'true';
    });
    const payBtn = dialog.querySelector('#outbound-pay-btn');
    if (payBtn && payBtn.dataset.originalText) {
      payBtn.textContent = payBtn.dataset.originalText;
    }
  }

  function readOutboundForm(dialog) {
    const getValue = (field) => {
      const element = dialog.querySelector(`[data-field="${field}"]`);
      return element ? String(element.value || '').trim() : '';
    };
    return {
      unit: getValue('unit'),
      customer: getValue('customer'),
      phone: getValue('phone'),
      province: getValue('province'),
      city: getValue('city'),
      district: getValue('district'),
      address: getValue('address'),
      paymentMethod: getValue('paymentMethod'),
      salesperson: getValue('salesperson'),
      remark: getValue('remark')
    };
  }

  function clearFieldError(dialog, field) {
    const errorEl = dialog.querySelector(`[data-error-for="${field}"]`);
    if (errorEl) errorEl.textContent = '';
    const input = dialog.querySelector(`[data-field="${field}"]`);
    if (input) input.removeAttribute('aria-invalid');
  }

  function setFieldError(dialog, field, message) {
    const errorEl = dialog.querySelector(`[data-error-for="${field}"]`);
    if (errorEl) errorEl.textContent = message;
    const input = dialog.querySelector(`[data-field="${field}"]`);
    if (input) input.setAttribute('aria-invalid', 'true');
  }

  function validateOutboundForm(dialog, requireManualProduct) {
    const values = readOutboundForm(dialog);
    const errors = {};
    if (!values.unit) errors.unit = '请选择收货单位';
    if (!values.customer) errors.customer = '请输入客户名称';
    if (!values.phone) errors.phone = '请输入联系电话';
    else if (!/^1[3-9]\d{9}$/.test(values.phone)) errors.phone = '请输入 11 位有效手机号';
    if (!values.province) errors.province = '请选择省';
    if (!values.city) errors.city = '请选择市';
    if (!values.district) errors.district = '请选择区';
    if (!values.address) errors.address = '请输入详细地址';
    else if (values.address.length < 5) errors.address = '详细地址至少 5 个字符';
    if (!values.paymentMethod) errors.paymentMethod = '请选择收款方式';
    if (!values.salesperson) errors.salesperson = '请选择销售人员';

    const fieldOrder = [
      'unit',
      'customer',
      'phone',
      'province',
      'city',
      'district',
      'address',
      'paymentMethod',
      'salesperson'
    ];
    fieldOrder.forEach((field) => {
      if (errors[field]) setFieldError(dialog, field, errors[field]);
      else clearFieldError(dialog, field);
    });

    if (requireManualProduct && activeModal && !activeModal.manualItemId) {
      showToast('请先选择一件可下单的一口价商品', 'warning');
      const picker = dialog.querySelector('#manual-product-select');
      if (picker) picker.focus();
      return null;
    }

    const firstInvalid = fieldOrder.find((field) => errors[field]);
    if (firstInvalid) {
      const input = dialog.querySelector(`[data-field="${firstInvalid}"]`);
      if (input) input.focus();
      showToast('请补全或修正订单必填信息', 'warning');
      return null;
    }

    return values;
  }

  function applyDraftToOrder(order, draft) {
    order.unit = draft.unit;
    order.customer = draft.customer;
    order.phone = draft.phone;
    order.province = draft.province;
    order.city = draft.city;
    order.district = draft.district;
    order.address = draft.address;
    order.paymentMethod = draft.paymentMethod;
    order.salesperson = draft.salesperson;
    order.remark = draft.remark;
  }

  function createManualOrders(draft, paid) {
    if (!activeModal || !activeModal.manualItemId) return null;
    const item = findInventoryItem(activeModal.manualItemId);
    if (!item || item.locked) {
      showToast('所选一口价商品已被占用，请重新选择', 'warning');
      return null;
    }
    const id = nextOrderNumber();
    const status = paid ? '已出库' : '待付款';
    const order = {
      id,
      customer: draft.customer,
      phone: draft.phone,
      unit: draft.unit,
      quantity: 1,
      status,
      price: item.fixedPrice,
      transactionNo: paid ? nextTransactionNumber(draft.paymentMethod) : '-',
      createdAt: formatNow(),
      salesperson: draft.salesperson,
      outboundPerson: paid ? DEFAULT_OUTBOUND_PERSON : '-',
      remark: draft.remark || '手工新建（演示）',
      paymentMethod: draft.paymentMethod,
      batchId: null,
      inventoryIds: [item.id],
      barcode: item.barcode,
      brand: item.brand,
      model: item.model,
      imei: item.imei,
      purchaseOrderNo: null,
      accountPhone: null,
      paidAt: paid ? formatNow() : null,
      province: draft.province,
      city: draft.city,
      district: draft.district,
      address: draft.address
    };
    item.locked = true;
    item.orderState = paid ? 'ordered' : 'pending';
    item.linkedOrderId = id;
    item.lockNote = paid ? '已出库' : '已生成待付款出库单';
    state.salesOrders.unshift(order);
    state.highlightedOrderIds.add(id);
    renderInventory();
    renderSales();
    return [order];
  }

  function createPurchaseOrders(orders, accountContext = {}) {
    const accountPhone = accountContext.accountPhone || state.currentAccountPhone;
    if (!accountPhone) return [];

    const created = [];
    orders.forEach((order) => {
      if (
        !order ||
        order.status !== '已出库' ||
        order.paymentMethod !== '闪回有品账户' ||
        order.purchaseOrderNo
      ) {
        return;
      }
      const inventoryItem =
        order.inventoryIds.map(findInventoryItem).find(Boolean) || null;
      const purchaseOrder = {
        id: nextPurchaseOrderNumber(),
        salesOrderId: order.id,
        accountPhone,
        brand: inventoryItem?.brand || order.brand || '一口价商品',
        model: inventoryItem?.model || order.model || '-',
        barcode: inventoryItem?.barcode || order.barcode || '-',
        imei: inventoryItem?.imei || order.imei || '-',
        unit: order.unit,
        address: getOrderAddress(order),
        price: Number(order.price) || 0,
        transactionNo: order.transactionNo,
        paidAt: order.paidAt || formatNow(),
        paymentMethod: '闪回有品账户',
        status: '采购成功'
      };
      order.purchaseOrderNo = purchaseOrder.id;
      order.accountPhone = accountPhone;
      created.push(purchaseOrder);
    });
    if (created.length > 0) {
      state.purchaseOrders.unshift(...created);
    }
    return created;
  }

  function cancelOrders(orderIds) {
    const targetIds = new Set(orderIds);
    const pendingOrders = state.salesOrders.filter(
      (order) => targetIds.has(order.id) && order.status === '待付款'
    );
    if (pendingOrders.length === 0) {
      closeModal({ restoreFocus: false, force: true });
      showToast('订单状态已变化，无法撤销', 'warning');
      return;
    }

    pendingOrders.forEach((order) => {
      order.status = '撤销';
      order.quantity = 0;
      order.price = 0;
      order.transactionNo = '-';
      order.outboundPerson = '-';
      if (order.remark && !order.remark.includes('已撤销')) {
        order.remark = `${order.remark}（已撤销）`;
      }
      order.inventoryIds.forEach((inventoryId) => {
        const item = findInventoryItem(inventoryId);
        if (!item || item.linkedOrderId !== order.id) return;
        item.locked = false;
        item.orderState = 'available';
        item.linkedOrderId = null;
        item.lockNote = '';
      });
      state.highlightedOrderIds.delete(order.id);
    });

    closeModal({ restoreFocus: false, force: true });
    renderInventory();
    renderSales();
    showToast(`已撤销 ${pendingOrders.length} 张出库单，对应一口价库存已解锁`, 'info');
  }

  function openBatchPayFromBanner() {
    if (!state.lastBatchId) return;
    const filteredOrderIds = new Set(getFilteredSales().map((order) => order.id));
    const pendingOrders = state.salesOrders.filter(
      (order) =>
        order.batchId === state.lastBatchId &&
        order.status === '待付款' &&
        filteredOrderIds.has(order.id)
    );
    if (pendingOrders.length === 0) {
      renderSales();
      showToast('当前批次没有待付款出库单', 'info');
      return;
    }
    openOutboundModal({
      mode: 'pay',
      orderIds: pendingOrders.map((order) => order.id),
      source: 'batch',
      defaultPaymentMethod: '闪回有品账户'
    });
  }

  function handleSalesTableClick(event) {
    const button = event.target.closest('[data-sales-action]');
    if (!button) return;
    const orderId = button.dataset.id;
    if (button.dataset.salesAction === 'pay') {
      openOutboundModal({
        mode: 'pay',
        orderIds: [orderId],
        source: 'row',
        defaultPaymentMethod: '闪回有品账户'
      });
    } else if (button.dataset.salesAction === 'after-sales') {
      openAfterSalesModal(orderId);
    } else {
      openOutboundModal({ mode: 'view', orderIds: [orderId] });
    }
  }

  function bindStaticEvents() {
    dom.inventoryQueryBtn.addEventListener('click', applyInventoryFilters);
    dom.inventoryResetBtn.addEventListener('click', resetInventoryFilters);
    dom.inventoryExpandBtn.addEventListener('click', () =>
      toggleExpand(dom.inventoryExpandBtn, dom.inventoryExtraFilters)
    );
    dom.inventoryBarcode.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        applyInventoryFilters();
      }
    });
    dom.inventoryModel.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        applyInventoryFilters();
      }
    });

    dom.inventoryTable.addEventListener('change', (event) => {
      const target = event.target;
      if (target === dom.inventorySelectAll) {
        const selectableVisible = getFilteredInventory().filter((item) => !item.locked);
        if (target.checked) {
          selectableVisible.forEach((item) => state.selectedIds.add(item.id));
        } else {
          selectableVisible.forEach((item) => state.selectedIds.delete(item.id));
        }
        renderInventory();
        return;
      }
      if (target.classList.contains('row-checkbox')) {
        toggleInventorySelection(target.dataset.id);
      }
    });

    dom.inventoryTableBody.addEventListener('click', (event) => {
      const button = event.target.closest('.row-select-btn');
      if (!button) return;
      toggleInventorySelection(button.dataset.id);
    });

    dom.clearSelectionBtn.addEventListener('click', () => {
      state.selectedIds.clear();
      renderInventory();
    });

    dom.batchOrderBtn.addEventListener('click', openBatchSummaryModal);
    dom.inventoryExportBtn.addEventListener('click', exportInventory);
    dom.inventoryRefreshBtn.addEventListener('click', () => {
      renderInventory();
      showToast('一口价列表已刷新', 'info');
    });

    dom.salesQueryBtn.addEventListener('click', applySalesFilters);
    dom.salesResetBtn.addEventListener('click', resetSalesFilters);
    dom.salesExpandBtn.addEventListener('click', () =>
      toggleExpand(dom.salesExpandBtn, dom.salesExtraFilters)
    );
    dom.salesNumber.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        applySalesFilters();
      }
    });

    dom.salesNewBtn.addEventListener('click', () => {
      openOutboundModal({ mode: 'manual' });
    });
    dom.salesExportBtn.addEventListener('click', exportSales);
    dom.salesRefreshBtn.addEventListener('click', () => {
      state.highlightedOrderIds.clear();
      renderSales();
      showToast('销售报表已刷新', 'info');
    });
    dom.salesTableBody.addEventListener('click', handleSalesTableClick);
    dom.afterSalesTableBody.addEventListener('click', handleAfterSalesTableClick);
    dom.salesBatchDismissBtn.addEventListener('click', () => {
      state.batchDismissed = true;
      renderSales();
      showToast('待付款出库单已保留，可在列表中继续付款', 'info');
    });
    dom.salesBatchPayBtn.addEventListener('click', openBatchPayFromBanner);

    dom.headerExportBtn.addEventListener('click', exportCurrentPage);
    dom.headerAppBtn.addEventListener('click', openAppOrdersModal);
    dom.loginAccountSelect.addEventListener('change', () => {
      state.currentAccountPhone = dom.loginAccountSelect.value;
      renderAccountControls();
      if (activeModal && activeModal.templateId === 'app-orders-template') {
        renderAppOrdersModal(activeModal.dialog);
      }
    });

    dom.modalRoot.addEventListener('click', (event) => {
      if (event.target.closest('[data-modal-close]') || event.target.matches('[data-modal-backdrop]')) {
        closeModal();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (!activeModal) return;
      if (event.key === 'Escape') {
        if (activeModal.busy) return;
        event.preventDefault();
        event.stopPropagation();
        closeModal();
        return;
      }
      trapModalFocus(event);
    });

    window.addEventListener('hashchange', () => {
      if (activeModal) closeModal({ restoreFocus: false, force: true });
      renderRoute();
    });
    window.addEventListener('popstate', () => {
      if (activeModal) closeModal({ restoreFocus: false, force: true });
      renderRoute();
    });
  }

  function init() {
    cacheDom();
    if (!window.location.hash) {
      window.history.replaceState(null, '', '#fixed-price');
    }
    bindStaticEvents();
    setExpandButtonState(dom.inventoryExpandBtn, false);
    setExpandButtonState(dom.salesExpandBtn, false);
    renderAccountControls();
    renderRoute();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
