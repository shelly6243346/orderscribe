/* Sample data for the OrderScribe demo.
   Every account, price, and message is fictional. */
(function (root) {
  var OS = root.OrderScribe = root.OrderScribe || {};

  OS.DEMO_DAY = "2026-11-30T12:00:00";
  OS.CUTOFF_HOUR = 14;
  OS.CUTOFF_LABEL = "2:00 PM";

  OS.PHRASES = [
    {
      mode: "last-friday",
      label: "same as last Friday",
      means: "Repeat that customer's most recent Friday order from the sample history.",
      patterns: [
        "same as last friday",
        "igual que el viernes pasado",
        "igual que el viernes",
        "跟上周五一样",
        "跟星期五一样",
        "和上周五一样",
        "与上周五一样",
        "跟上星期五一样"
      ]
    },
    {
      mode: "last-week",
      label: "same as last week",
      means: "Repeat the sample order tagged as last week for that customer.",
      patterns: [
        "same as last week",
        "como la semana pasada",
        "跟上周一样",
        "和上周一样",
        "与上周一样",
        "跟上星期一样"
      ]
    },
    {
      mode: "usual",
      label: "the usual / 老样子 / lo de siempre",
      means: "Repeat the customer's usual order from the sample book.",
      patterns: [
        "the usual",
        "usual order",
        "as usual",
        "lo de siempre",
        "老样子",
        "照旧",
        "跟平时一样"
      ]
    }
  ];

  function item(sku, name, category, unit, price, aliases) {
    return {
      sku: sku,
      name: name,
      category: category,
      unit: unit,
      price: price,
      aliases: aliases.map(function (text) {
        return { text: text, source: "sample" };
      })
    };
  }

  OS.CATALOG = [
    item("ALB-LON", "Albacore tuna loin", "Seafood", "lb", 14.5, [
      "albacore", "albacore tuna", "albacore tuna loin", "albacore loin", "AC", "white tuna",
      "longfin", "longfin tuna", "atún blanco", "atun blanco", "长鳍金枪鱼", "白金枪", "长鳍"
    ]),
    item("YFT-LON", "Yellowfin tuna loin", "Seafood", "lb", 16.75, [
      "yellowfin", "yellowfin tuna", "yellowfin tuna loin", "ahi", "YF", "YFT",
      "atún aleta amarilla", "atun aleta amarilla", "黄鳍金枪鱼", "黄鳍"
    ]),
    item("SAL-ATL", "Atlantic salmon fillet", "Seafood", "lb", 12.9, [
      "atlantic salmon", "atlantic salmon fillet", "salmon atlantic", "salmón atlántico",
      "salmon atlantico", "大西洋三文鱼", "三文鱼"
    ]),
    item("SAL-SOC", "Sockeye salmon fillet", "Seafood", "lb", 15.6, [
      "sockeye", "sockeye salmon", "sockeye salmon fillet", "red salmon", "salmón sockeye",
      "salmon sockeye", "红鲑", "红三文鱼", "三文鱼"
    ]),
    item("SAL-KIN", "King salmon fillet", "Seafood", "lb", 22.4, [
      "king salmon", "king salmon fillet", "chinook", "chinook salmon", "salmón real",
      "salmon real", "帝王鲑", "国王三文鱼", "三文鱼"
    ]),
    item("SAL-SMK", "Smoked salmon side", "Seafood", "ea", 32, [
      "smoked salmon", "smoked salmon side", "lox", "salmón ahumado", "salmon ahumado", "烟熏三文鱼"
    ]),
    item("SHR-1620", "Shrimp 16/20 peeled", "Seafood", "lb", 9.85, [
      "16/20 shrimp", "16/20", "shrimp 16/20", "peeled shrimp 16/20", "camarón 16/20",
      "camaron 16/20", "camarones 16/20", "16/20虾", "虾", "大虾"
    ]),
    item("SHR-U15", "Shrimp U-15", "Seafood", "lb", 13.4, [
      "u-15 shrimp", "u15 shrimp", "u-15", "u15", "colossal shrimp", "camarón u15",
      "camaron u15", "虾", "大虾"
    ]),
    item("LOB-TL6", "Lobster tail 6 oz", "Seafood", "ea", 18.75, [
      "lobster tail", "lobster tails", "lobster", "langosta", "cola de langosta", "龙虾尾", "龙虾"
    ]),
    item("COD-FIL", "Pacific cod fillet", "Seafood", "lb", 8.95, [
      "cod", "cod fillet", "pacific cod", "pacific cod fillet", "bacalao", "filete de bacalao", "鳕鱼"
    ]),
    item("HAL-FIL", "Halibut fillet", "Seafood", "lb", 21.8, [
      "halibut", "halibut fillet", "大比目鱼", "比目鱼"
    ]),
    item("SCL-U10", "Sea scallops U-10", "Seafood", "lb", 24.5, [
      "scallops", "sea scallops", "scallop", "u-10 scallops", "vieiras", "扇贝"
    ]),
    item("OYS-PAC", "Pacific oysters", "Seafood", "dz", 16.25, [
      "pacific oysters", "oysters", "oyster", "ostras", "ostras del pacifico", "生蚝", "牡蛎"
    ]),
    item("MUS-PEI", "PEI mussels", "Seafood", "lb", 4.35, [
      "mussels", "pei mussels", "mussel", "mejillones", "青口", "青口贝", "贻贝"
    ]),
    item("CAL-STK", "Calamari steak", "Seafood", "lb", 7.7, [
      "calamari", "calamari steak", "squid", "calamares", "鱿鱼"
    ]),
    item("BRN-WHL", "Whole branzino", "Seafood", "ea", 11.25, [
      "branzino", "whole branzino", "european seabass", "lubina", "海鲈", "鲈鱼"
    ]),
    item("LEM-CS", "Lemons", "Produce", "cs", 42, [
      "lemons", "lemon", "limones", "limón", "limon", "柠檬"
    ]),
    item("ONI-YEL", "Yellow onions", "Produce", "cs", 27.5, [
      "yellow onions", "onions", "onion", "cebolla", "cebollas", "cebollas amarillas", "洋葱", "黄洋葱"
    ]),
    item("GAR-LB", "Garlic", "Produce", "lb", 3.4, [
      "garlic", "ajo", "大蒜", "蒜"
    ]),
    item("HER-MIX", "Mixed herbs", "Produce", "bunch", 3.75, [
      "mixed herbs", "herbs", "hierbas", "香草"
    ]),
    item("RIC-JAS", "Jasmine rice 25 lb", "Grocery", "bag", 28.5, [
      "jasmine rice", "jasmine rice 25 lb", "rice", "arroz jazmín", "arroz jazmin", "arroz", "茉莉香米", "香米"
    ]),
    item("SOY-GAL", "Soy sauce", "Grocery", "gal", 11.8, [
      "soy sauce", "soy", "salsa de soja", "salsa de soya", "酱油"
    ]),
    item("OIL-OLV", "Olive oil 3 L", "Grocery", "ea", 24.9, [
      "olive oil", "aceite de oliva", "橄榄油"
    ]),
    item("FLO-AP", "All-purpose flour 50 lb", "Grocery", "bag", 22.4, [
      "all-purpose flour", "ap flour", "flour", "harina", "面粉", "中筋面粉"
    ]),
    item("PNK-CS", "Panko breadcrumbs", "Grocery", "cs", 36.2, [
      "panko", "panko breadcrumbs", "breadcrumbs", "pan rallado", "面包糠"
    ]),
    item("BUT-UNS", "Unsalted butter", "Dairy", "lb", 4.95, [
      "unsalted butter", "butter", "mantequilla", "黄油", "无盐黄油"
    ]),
    item("CRM-HVY", "Heavy cream", "Dairy", "qt", 6.55, [
      "heavy cream", "cream", "crema", "crema para batir", "淡奶油", "奶油"
    ]),
    item("CAP-JAR", "Capers", "Grocery", "jar", 7.4, [
      "capers", "alcaparras", "酸豆"
    ]),
    item("RIB-EYE", "Beef ribeye", "Meat", "lb", 19.25, [
      "ribeye", "beef ribeye", "rib eye", "ribeye steak", "ojo de bife", "肋眼", "肋眼牛排"
    ]),
    item("CHK-BRS", "Chicken breast", "Meat", "lb", 4.25, [
      "chicken breast", "chicken", "pechuga", "pechuga de pollo", "鸡胸", "鸡胸肉"
    ])
  ];

  function hist(id, date, weekday, title, tags, lines) {
    return { id: id, date: date, weekday: weekday, title: title, tags: tags || [], lines: lines };
  }

  OS.CUSTOMERS = [
    {
      id: "harbor",
      name: "Harbor & Rye",
      account: "NR-1044",
      buyer: "Maya Chen",
      channel: "sms",
      phone: "(206) 555-0144",
      email: "maya@harbor-rye.example",
      notes: "Fictional account. Morning delivery, side door.",
      matchPhrases: ["Harbor & Rye", "Maya Chen"],
      usual: [
        { sku: "SAL-ATL", qty: 10, unit: "lb" },
        { sku: "SHR-1620", qty: 8, unit: "lb" },
        { sku: "LEM-CS", qty: 1, unit: "cs" }
      ],
      history: [
        hist("ord-harbor-1127", "2026-11-27", 5, "Friday, Nov 27", [], [
          { sku: "SAL-ATL", qty: 12, unit: "lb" },
          { sku: "HAL-FIL", qty: 6, unit: "lb" },
          { sku: "OYS-PAC", qty: 2, unit: "dz" }
        ]),
        hist("ord-harbor-1124", "2026-11-24", 1, "Monday, Nov 24", ["last-week"], [
          { sku: "SAL-ATL", qty: 10, unit: "lb" },
          { sku: "SHR-1620", qty: 8, unit: "lb" },
          { sku: "LEM-CS", qty: 1, unit: "cs" }
        ])
      ]
    },
    {
      id: "oak",
      name: "The Oak Room",
      account: "NR-4418",
      buyer: "Elena Voss",
      channel: "email",
      phone: "(206) 555-0188",
      email: "elena@oakroom.example",
      notes: "Fictional account. Deliver before 9:00 AM Friday service.",
      matchPhrases: ["The Oak Room", "Oak Room", "Elena Voss", "Chef Elena"],
      usual: [
        { sku: "SAL-KIN", qty: 4, unit: "lb" },
        { sku: "LOB-TL6", qty: 2, unit: "ea" }
      ],
      history: [
        hist("ord-oak-1127", "2026-11-27", 5, "Friday, Nov 27", [], [
          { sku: "SAL-KIN", qty: 4, unit: "lb" },
          { sku: "LOB-TL6", qty: 2, unit: "ea" },
          { sku: "OYS-PAC", qty: 1, unit: "dz" },
          { sku: "BUT-UNS", qty: 2, unit: "lb" }
        ]),
        hist("ord-oak-1121", "2026-11-21", 6, "Saturday, Nov 21", [], [
          { sku: "SAL-KIN", qty: 5, unit: "lb" },
          { sku: "CRM-HVY", qty: 2, unit: "qt" }
        ])
      ]
    },
    {
      id: "lotus",
      name: "Golden Lotus",
      account: "NR-2201",
      buyer: "Chef Zhang",
      channel: "wechat",
      phone: "(206) 555-0173",
      email: "zhang@goldenlotus.example",
      notes: "Fictional account. Orders often arrive in Chinese on WeChat.",
      matchPhrases: ["Golden Lotus", "金莲记", "张厨", "Chef Zhang"],
      usual: [
        { sku: "YFT-LON", qty: 10, unit: "lb" },
        { sku: "SHR-1620", qty: 6, unit: "lb" },
        { sku: "RIC-JAS", qty: 1, unit: "bag" },
        { sku: "SOY-GAL", qty: 1, unit: "gal" }
      ],
      history: [
        hist("ord-lotus-1127", "2026-11-27", 5, "Friday, Nov 27", [], [
          { sku: "YFT-LON", qty: 8, unit: "lb" },
          { sku: "SCL-U10", qty: 4, unit: "lb" },
          { sku: "LEM-CS", qty: 1, unit: "cs" }
        ]),
        hist("ord-lotus-1125", "2026-11-25", 3, "Wednesday, Nov 25", [], [
          { sku: "YFT-LON", qty: 10, unit: "lb" },
          { sku: "RIC-JAS", qty: 2, unit: "bag" }
        ])
      ]
    },
    {
      id: "mendoza",
      name: "Casa Mendoza",
      account: "NR-3180",
      buyer: "Luis Ortega",
      channel: "sms",
      phone: "(206) 555-0160",
      email: "luis@casamendoza.example",
      notes: "Fictional account. Messages are often in Spanish.",
      matchPhrases: ["Casa Mendoza", "Luis Ortega"],
      usual: [
        { sku: "ALB-LON", qty: 10, unit: "lb" },
        { sku: "LEM-CS", qty: 2, unit: "cs" }
      ],
      history: [
        hist("ord-mendoza-1127", "2026-11-27", 5, "Friday, Nov 27", [], [
          { sku: "ALB-LON", qty: 10, unit: "lb" },
          { sku: "LEM-CS", qty: 2, unit: "cs" },
          { sku: "COD-FIL", qty: 4, unit: "lb" }
        ]),
        hist("ord-mendoza-1124", "2026-11-24", 1, "Monday, Nov 24", ["last-week"], [
          { sku: "ALB-LON", qty: 15, unit: "lb" },
          { sku: "ONI-YEL", qty: 1, unit: "cs" }
        ])
      ]
    },
    {
      id: "pier",
      name: "Pier 19 Oyster Bar",
      account: "NR-1902",
      buyer: "Dana Whitlow",
      channel: "voicemail",
      phone: "(206) 555-0190",
      email: "dana@pier19.example",
      notes: "Fictional account. Often calls before the kitchen opens.",
      matchPhrases: ["Pier 19 Oyster Bar", "Pier 19", "Dana Whitlow"],
      usual: [
        { sku: "OYS-PAC", qty: 2, unit: "dz" },
        { sku: "MUS-PEI", qty: 8, unit: "lb" }
      ],
      history: [
        hist("ord-pier-1127", "2026-11-27", 5, "Friday, Nov 27", [], [
          { sku: "OYS-PAC", qty: 2, unit: "dz" },
          { sku: "MUS-PEI", qty: 6, unit: "lb" }
        ]),
        hist("ord-pier-1125", "2026-11-25", 3, "Wednesday, Nov 25", [], [
          { sku: "OYS-PAC", qty: 3, unit: "dz" },
          { sku: "MUS-PEI", qty: 8, unit: "lb" },
          { sku: "BRN-WHL", qty: 4, unit: "ea" },
          { sku: "LOB-TL6", qty: 2, unit: "ea" }
        ])
      ]
    },
    {
      id: "nonna",
      name: "Nonna's Kitchen",
      account: "NR-2775",
      buyer: "Rosa Bellini",
      channel: "handwritten",
      phone: "(206) 555-0128",
      email: "rosa@nonnas.example",
      notes: "Fictional account. Orders arrive as a photo of a handwritten note.",
      matchPhrases: ["Nonna's Kitchen", "Rosa Bellini", "Nonna"],
      usual: [
        { sku: "CHK-BRS", qty: 12, unit: "lb" },
        { sku: "GAR-LB", qty: 4, unit: "lb" }
      ],
      history: [
        hist("ord-nonna-1126", "2026-11-26", 4, "Thursday, Nov 26", [], [
          { sku: "CHK-BRS", qty: 10, unit: "lb" },
          { sku: "GAR-LB", qty: 4, unit: "lb" }
        ]),
        hist("ord-nonna-1124", "2026-11-24", 1, "Monday, Nov 24", ["last-week"], [
          { sku: "CHK-BRS", qty: 15, unit: "lb" },
          { sku: "GAR-LB", qty: 8, unit: "lb" },
          { sku: "FLO-AP", qty: 2, unit: "bag" },
          { sku: "BUT-UNS", qty: 3, unit: "lb" },
          { sku: "OIL-OLV", qty: 1, unit: "ea" }
        ])
      ]
    },
    {
      id: "steak",
      name: "North Harbor Steak",
      account: "NR-5502",
      buyer: "Chris Dalton",
      channel: "email",
      phone: "(206) 555-0155",
      email: "chris@northharborsteak.example",
      notes: "Fictional account. Cutoff misses roll to the next delivery day.",
      matchPhrases: ["North Harbor Steak", "Chris Dalton"],
      usual: [
        { sku: "RIB-EYE", qty: 15, unit: "lb" },
        { sku: "SCL-U10", qty: 4, unit: "lb" }
      ],
      history: [
        hist("ord-steak-1127", "2026-11-27", 5, "Friday, Nov 27", [], [
          { sku: "RIB-EYE", qty: 18, unit: "lb" },
          { sku: "SCL-U10", qty: 5, unit: "lb" },
          { sku: "PNK-CS", qty: 1, unit: "cs" }
        ]),
        hist("ord-steak-1121", "2026-11-21", 6, "Saturday, Nov 21", [], [
          { sku: "RIB-EYE", qty: 15, unit: "lb" }
        ])
      ]
    },
    {
      id: "lumen",
      name: "Bistro Lumen",
      account: "NR-6088",
      buyer: "Andre Pell",
      channel: "sms",
      phone: "(206) 555-0133",
      email: "andre@bistrolumen.example",
      notes: "Fictional account. Credits often follow the next morning.",
      matchPhrases: ["Bistro Lumen", "Andre Pell"],
      usual: [
        { sku: "COD-FIL", qty: 8, unit: "lb" },
        { sku: "LEM-CS", qty: 1, unit: "cs" }
      ],
      history: [
        hist("ord-lumen-1129", "2026-11-29", 0, "Sunday, Nov 29", [], [
          { sku: "COD-FIL", qty: 10, unit: "lb" },
          { sku: "LEM-CS", qty: 2, unit: "cs" },
          { sku: "CHK-BRS", qty: 6, unit: "lb" }
        ]),
        hist("ord-lumen-1126", "2026-11-26", 4, "Thursday, Nov 26", [], [
          { sku: "COD-FIL", qty: 8, unit: "lb" }
        ])
      ]
    }
  ];

  OS.MESSAGES = [
    {
      id: "msg-harbor",
      channel: "sms",
      customerId: "harbor",
      receivedAt: "2026-11-30T07:12:00",
      subject: "",
      raw: "Hey it's Maya at Harbor & Rye. For tomorrow morning:\nsame as last Friday\n15 lb AC\n10 lb 16/20 shrimp\n8 lb salmon\n1 cs panko\nThanks"
    },
    {
      id: "msg-oak",
      channel: "email",
      customerId: "oak",
      receivedAt: "2026-11-30T07:48:00",
      subject: "Order for Friday service",
      raw: "Please enter the following for The Oak Room, account 4418:\n\n- 6 lb king salmon fillet\n- 4 ea lobster tails\n- 2 dz Pacific oysters\n- 3 lb unsalted butter\n- 1 gal soy sauce\n- 2 qt heavy cream\n\nDeliver before 9am. Thanks, Chef Elena."
    },
    {
      id: "msg-lotus",
      channel: "wechat",
      customerId: "lotus",
      receivedAt: "2026-11-30T08:05:00",
      subject: "",
      raw: "金莲记 张厨\n明天早上要：\n长鳍金枪鱼 10磅\n虾 8磅\n茉莉香米 2袋\n酱油 1加仑\n柠檬 1箱\n谢谢"
    },
    {
      id: "msg-mendoza",
      channel: "sms",
      customerId: "mendoza",
      receivedAt: "2026-11-30T09:21:00",
      subject: "",
      raw: "Hola, soy Luis de Casa Mendoza. Pedido para mañana:\n3 cajas de limones\n20 libras de atún blanco\n8 lb camarón 16/20\n2 bolsas de arroz jazmín\n12 lb bacalao\n1 caja de cebollas\nGracias"
    },
    {
      id: "msg-pier",
      channel: "voicemail",
      customerId: "pier",
      receivedAt: "2026-11-30T06:42:00",
      subject: "Voicemail transcript",
      raw: "Voicemail from Dana at Pier 19 Oyster Bar, received 6:42am.\nHi, it's Dana. Can you put us down for two dozen Pacific oysters, ten pounds of mussels, six whole branzino, and a case of lemons?\nAlso we were shorted two lobster tails on Tuesday's order — can you credit those?\nThanks."
    },
    {
      id: "msg-nonna",
      channel: "handwritten",
      customerId: "nonna",
      receivedAt: "2026-11-30T10:05:00",
      subject: "OCR of a handwritten note",
      raw: "OCR from a photo of a handwritten note — Nonna's Kitchen, dated Tuesday.\nsame as last week\nplus 2 cs yellow onions\n5 lb unsalted butter"
    },
    {
      id: "msg-steak",
      channel: "email",
      customerId: "steak",
      receivedAt: "2026-11-30T14:36:00",
      subject: "Need this if it still makes cutoff",
      raw: "From: grill@northharborsteak.example\nNeed this on the truck if it still makes cutoff:\n20 lb ribeye\n6 lb salmon\n4 lb sea scallops\n2 cs panko\nIf this misses cutoff, push to tomorrow.\nThanks, Chris"
    },
    {
      id: "msg-lumen",
      channel: "sms",
      customerId: "lumen",
      receivedAt: "2026-11-30T11:18:00",
      subject: "",
      raw: "This is Andre at Bistro Lumen. The cod fillet on yesterday's delivery was short 3 lb and one case of lemons arrived damaged. Please credit both."
    },
    {
      id: "msg-lotus-usual",
      channel: "wechat",
      customerId: "lotus",
      receivedAt: "2026-11-30T08:41:00",
      subject: "",
      raw: "老样子，再加 5公斤三文鱼。金莲记"
    }
  ];

  OS.SEED_CREDITS = [
    {
      id: "cr-seed-lotus",
      customerId: "lotus",
      messageId: null,
      receivedAt: "2026-11-26T16:10:00",
      reason: "wrong",
      qty: 6,
      unit: "lb",
      sku: "SAL-ATL",
      name: "Atlantic salmon fillet",
      query: "atlantic salmon",
      status: "matched",
      confidence: 1,
      candidates: [],
      flags: ["Sample credit already in the queue."],
      unitPrice: 12.9,
      priceQty: 6,
      lineTotal: 77.4,
      raw: "Received Atlantic salmon fillet instead of yellowfin tuna loin, 6 lb.",
      note: "Fictional credit from Wednesday, Nov 26. The kitchen asked for yellowfin and received Atlantic salmon.",
      source: "sample"
    }
  ];

  OS.CHANNELS = {
    sms: "SMS",
    email: "Email",
    wechat: "WeChat",
    voicemail: "Voicemail",
    handwritten: "Handwritten",
    paste: "Pasted"
  };

  OS.seedState = function () {
    return {
      version: 1,
      distributor: {
        name: "Northline Seafood & Provisions",
        city: "Port Meridian",
        note: "Fictional sample distributor. Prices are sample prices."
      },
      catalog: JSON.parse(JSON.stringify(OS.CATALOG)),
      customers: JSON.parse(JSON.stringify(OS.CUSTOMERS)),
      messages: JSON.parse(JSON.stringify(OS.MESSAGES)).map(function (message) {
        message.status = "open";
        message.review = null;
        return message;
      }),
      orders: [],
      seedCredits: JSON.parse(JSON.stringify(OS.SEED_CREDITS)),
      creditStatus: {},
      orderSeq: 2501
    };
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
