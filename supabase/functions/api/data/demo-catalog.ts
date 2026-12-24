export interface DemoCategorySeed {
  nameAr: string;
  slug: string;
  descriptionAr: string;
  imageUrl: string;
  sortOrder: number;
}

export interface DemoProductVariantSeed {
  labelAr: string;
  attributes: Record<string, string>;
  sku: string;
  priceYer: number | null;
  stock: number;
}

export interface DemoProductSeed {
  categorySlug: string;
  nameAr: string;
  slug: string;
  sku: string;
  shortDescriptionAr: string;
  descriptionAr: string;
  priceYer: number;
  compareAtPriceYer: number | null;
  stock: number;
  lowStockThreshold: number;
  hasVariants: boolean;
  isFeatured: boolean;
  imageUrl: string;
  variants?: DemoProductVariantSeed[];
}

export const DEMO_CATEGORIES: DemoCategorySeed[] = [
  {
    nameAr: 'العطور والعود',
    slug: 'perfumes-oud',
    descriptionAr: 'توليفات شرقية فاخرة، دهن عود معتّق، ومباخر سيراميك بتصاميم هادئة.',
    imageUrl: '/demo-products/cat-perfumes-oud.jpg',
    sortOrder: 1,
  },
  {
    nameAr: 'الأناقة والإكسسوارات',
    slug: 'fashion-accessories',
    descriptionAr: 'ساعات كلاسيكية، نظارات شمسية مستقطبة، ومنتجات جلد طبيعي منتقاة.',
    imageUrl: '/demo-products/cat-fashion-accessories.jpg',
    sortOrder: 2,
  },
  {
    nameAr: 'التقنية والصوتيات',
    slug: 'tech-audio',
    descriptionAr: 'أجهزة صوتية لاسلكية بألوان ترابية دافئة وأداء نقّي يرافقك طوال اليوم.',
    imageUrl: '/demo-products/cat-tech-audio.jpg',
    sortOrder: 3,
  },
  {
    nameAr: 'المنزل والضيافة',
    slug: 'home-living',
    descriptionAr: 'قطع سيراميك يدوية، شموع ترافرتين معطرة، وإضاءات دافئة تجمّل مساحتك.',
    imageUrl: '/demo-products/cat-home-living.jpg',
    sortOrder: 4,
  },
];

export const DEMO_PRODUCTS: DemoProductSeed[] = [
  // ==================== العطور والعود ====================
  {
    categorySlug: 'perfumes-oud',
    nameAr: 'عطر بارادايس ساندز — أو دو برفيوم',
    slug: 'paradise-sands-edp',
    sku: 'DEMO-PRD-01',
    shortDescriptionAr: 'نفحات الهيل والعنبر الدافئ مع قاعدة من خشب الصندل والمسك الأبيض.',
    descriptionAr:
      'توليفة بارادايس المميزة المصممة لمن يفضل الفخامة الهادئة. يفتتح العطر بمقدمة منعشة من البرغموت والهيل الفاخر، يتبعه قلب دافئ من العنبر والعود الناعم، ويستقر على قاعدة مخملية من خشب الصندل والفانيليا والمسك الأبيض.\n\n• التركيز: Eau de Parfum (ثبات عالٍ يدوم حتى 12 ساعة)\n• الزجاجة: زجاج مصنفر عاجي مع غطاء حجري زيتوني وعنق ذهبي مصقول\n• مناسب للرجال والنساء وللاستخدام اليومي والمناسبات.',
    priceYer: 28000,
    compareAtPriceYer: 34000,
    stock: 20,
    lowStockThreshold: 5,
    hasVariants: true,
    isFeatured: true,
    imageUrl: '/demo-products/01-paradise-sands-perfume.jpg',
    variants: [
      { labelAr: '50 مل', attributes: { الحجم: '50 مل' }, sku: 'DEMO-PRD-01-50', priceYer: 28000, stock: 12 },
      { labelAr: '100 مل', attributes: { الحجم: '100 مل' }, sku: 'DEMO-PRD-01-100', priceYer: 42000, stock: 8 },
    ],
  },
  {
    categorySlug: 'perfumes-oud',
    nameAr: 'دهن عود كمبودي معتّق ملكي',
    slug: 'royal-cambodian-oud-oil',
    sku: 'DEMO-PRD-02',
    shortDescriptionAr: 'دهن عود نقي طبيعي 100% بنفحات خشبية سويتية دافئة في علبة مخملية.',
    descriptionAr:
      'مستخلص بعناية من أجود أشجار العود الكمبودي المعتّق، يتميز برائحة عميقة تجمع بين الدفء الخشبي واللمسة العسلية الراقية التي تتطور بثبات ملحوظ على البشرة والملابس.\n\n• النقاء: طبيعي 100% خالٍ من الإضافات الصناعية\n• التغليف: قارورة كريستال بغطاء ذهبي منقوش داخل علبة مخمل زيتوني فاخرة\n• مثالي للإهداء الفاخر والأعياد.',
    priceYer: 36000,
    compareAtPriceYer: null,
    stock: 10,
    lowStockThreshold: 3,
    hasVariants: true,
    isFeatured: true,
    imageUrl: '/demo-products/02-cambodian-oud-oil.jpg',
    variants: [
      { labelAr: 'ربع تولة', attributes: { الحجم: 'ربع تولة' }, sku: 'DEMO-PRD-02-Q', priceYer: 36000, stock: 6 },
      { labelAr: 'نصف تولة', attributes: { الحجم: 'نصف تولة' }, sku: 'DEMO-PRD-02-H', priceYer: 65000, stock: 4 },
    ],
  },
  {
    categorySlug: 'perfumes-oud',
    nameAr: 'مبخرة سيراميك ترابية بغطاء ذهبي',
    slug: 'ceramic-gold-mabkhara',
    sku: 'DEMO-PRD-03',
    shortDescriptionAr: 'مبخرة فنية من السيراميك المطفي مع غطاء معدني ذهبي مخرّم لتوزيع مثالي للبخور.',
    descriptionAr:
      'قطعة ديكور وضيافة أنيقة تضيف دفئاً خاصاً للمجلس أو المكتب. مصنوعة من السيراميك العاجي المطفي المقاوم للحرارة مع غطاء ذهبي مطفي مخرّم يسمح بتدفق الدخان العطري بانسيابية هادئة.\n\n• الخامة: سيراميك عالي التحمل + غطاء معدني مذهب\n• سهلة التنظيف وآمنة على الأسطح\n• تتناغم مع أنماط الديكور العصري والكلاسيكي.',
    priceYer: 14500,
    compareAtPriceYer: 18000,
    stock: 18,
    lowStockThreshold: 5,
    hasVariants: false,
    isFeatured: false,
    imageUrl: '/demo-products/03-ceramic-incense-burner.jpg',
  },
  {
    categorySlug: 'perfumes-oud',
    nameAr: 'مجموعة اكتشاف العطور الشرقية (4 عبوات)',
    slug: 'oriental-perfume-discovery-set',
    sku: 'DEMO-PRD-04',
    shortDescriptionAr: '4 عطور مركّزة بحجم السفر (15 مل لكل عبوة) داخل صندوق هدايا زيتوني فاخر.',
    descriptionAr:
      'اكتشف عالم بارادايس العطري في صندوق واحد متكامل يضم 4 توليفات متوازنة: رمال العنبر، عود المساء، مسك الزيتون، وفانيليا الصندل.\n\n• المحتوى: 4 عبوات × 15 مل برذاذ ناعم وغطاء ذهبي\n• حجم عملي للسفر والاستخدام اليومي\n• صندوق صلب مبطّن بالمخمل العاجي جاهز للإهداء.',
    priceYer: 31000,
    compareAtPriceYer: 38000,
    stock: 14,
    lowStockThreshold: 4,
    hasVariants: false,
    isFeatured: true,
    imageUrl: '/demo-products/04-oriental-discovery-set.jpg',
  },
  {
    categorySlug: 'perfumes-oud',
    nameAr: 'طقم بارادايس الملكي للعطور والبخور',
    slug: 'paradise-royal-oud-bundle',
    sku: 'DEMO-PRD-05',
    shortDescriptionAr: 'يجمع بين عطر بارادايس ساندز والمبخرة السيراميك في تجربة ضيافة متكاملة.',
    descriptionAr:
      'باقة هدايا استثنائية تجمع القطعتين الأكثر طلباً في قسم العطور والعود: عطر بارادايس ساندز أو دو برفيوم (100 مل) والمبخرة السيراميك ذات الغطاء الذهبي المخرّم مع عينة عود طبيعي.\n\n• وفر أكثر من 20% مقارنة بشراء كل قطعة منفردة\n• مثالي كهدايا زواج أو مناسبات خاصة.',
    priceYer: 48000,
    compareAtPriceYer: 58000,
    stock: 7,
    lowStockThreshold: 2,
    hasVariants: false,
    isFeatured: false,
    imageUrl: '/demo-products/05-royal-oud-gift-bundle.jpg',
  },

  // ==================== الأناقة والإكسسوارات ====================
  {
    categorySlug: 'fashion-accessories',
    nameAr: 'ساعة بارادايس كلاسيك — ميناء زيتوني',
    slug: 'paradise-classic-olive-watch',
    sku: 'DEMO-PRD-06',
    shortDescriptionAr: 'تصميم مينيمالي بإطار ذهبي مطفي وميناء زيتوني لامع وحزام جلد طبيعي جملي.',
    descriptionAr:
      'ساعة يومية راقية تجسّد هوية بارادايس في كل تفصيلة. ميناء زيتوني متدرج يعكس الضوء بهدوء مع عقارب ومؤشرات ذهبية دقيقة، محمية بزجاج ياقوتي مقاوم للخدش.\n\n• قطر الهيكل: 40 ملم — ستانلس ستيل مطلي بالذهب المطفي\n• الحزام: جلد طبيعي مبطن بلون جملي قابل للتبديل\n• مقاومة لرذاذ الماء اليومي (3 ATM).',
    priceYer: 39000,
    compareAtPriceYer: 46000,
    stock: 11,
    lowStockThreshold: 3,
    hasVariants: true,
    isFeatured: true,
    imageUrl: '/demo-products/06-olive-classic-watch.jpg',
    variants: [
      { labelAr: 'حزام جلد جملي', attributes: { اللون: 'جملي' }, sku: 'DEMO-PRD-06-CAM', priceYer: 39000, stock: 7 },
      { labelAr: 'حزام جلد زيتوني', attributes: { اللون: 'زيتوني' }, sku: 'DEMO-PRD-06-OLV', priceYer: 39000, stock: 4 },
    ],
  },
  {
    categorySlug: 'fashion-accessories',
    nameAr: 'نظارة شمسية أسيتات رملي مستقطبة',
    slug: 'sand-acetate-polarized-sunglasses',
    sku: 'DEMO-PRD-07',
    shortDescriptionAr: 'إطار أسيتات شفاف دافئ بنقشة السلحفاة الرملية وعدسات زيتونية UV400.',
    descriptionAr:
      'تجمع بين الخفة والوضوح البصري العالي. إطار مصنوع من الأسيتات الفاخر بلون رملي دافئ ومفصلات ذهبية متينة، مع عدسات مستقطبة تخفف التوهج وتحمي عينيك بالكامل.\n\n• الحماية: UV400 كاملة ضد الأشعة فوق البنفسجية\n• عدسات Polarized عالية النقاء باللون الزيتوني الداكن\n• تأتي مع حافظة فاخرة ومنديل تنظيف ناعم.',
    priceYer: 21000,
    compareAtPriceYer: 26000,
    stock: 15,
    lowStockThreshold: 4,
    hasVariants: false,
    isFeatured: true,
    imageUrl: '/demo-products/07-sand-acetate-sunglasses.jpg',
  },
  {
    categorySlug: 'fashion-accessories',
    nameAr: 'محفظة بطاقات جلد طبيعي نحيفة',
    slug: 'slim-leather-card-wallet',
    sku: 'DEMO-PRD-08',
    shortDescriptionAr: 'خياطة متقنة و6 فتحات للبطاقات وجيب للأوراق النقدية بتصميم جيب مريح.',
    descriptionAr:
      'محفظة عملية بتصميم نحيف جداً يحافظ على أناقة الجيب دون انتفاخ. مصنوعة من الجلد الطبيعي المحبّب بخياطة بارزة دقيقة تزداد جمالاً مع الاستخدام اليومي.\n\n• السعة: 6 بطاقات بنكية + جيب وسطي للعملات الورقية\n• حواف مطلية يدوياً لمقاومة التآكل\n• متوفرة بلونين: زيتوني عميق وجملي دافئ.',
    priceYer: 11500,
    compareAtPriceYer: null,
    stock: 25,
    lowStockThreshold: 6,
    hasVariants: true,
    isFeatured: false,
    imageUrl: '/demo-products/08-slim-leather-wallet.jpg',
    variants: [
      { labelAr: 'زيتوني عميق', attributes: { اللون: 'زيتوني' }, sku: 'DEMO-PRD-08-OLV', priceYer: 11500, stock: 15 },
      { labelAr: 'جملي دافئ', attributes: { اللون: 'جملي' }, sku: 'DEMO-PRD-08-CAM', priceYer: 11500, stock: 10 },
    ],
  },
  {
    categorySlug: 'fashion-accessories',
    nameAr: 'حقيبة كروس جلدية يومية بقفل ذهبي',
    slug: 'sand-leather-crossbody-bag',
    sku: 'DEMO-PRD-09',
    shortDescriptionAr: 'تصميم هندسي أنيق بلون رملي دافئ مع حواف زيتونية وقفل معدني مصقول.',
    descriptionAr:
      'رفيقة مثالية لإطلالتك اليومية والمناسبات المسائية. تجمع بين الهيكل المتماسك والجلد الناعم بلون رملي هادئ يتناغم مع كل الألوان، مع حزام كتف قابل للتعديل.\n\n• الأبعاد: 22 × 16 × 7 سم (تتسع للهاتف والمحفظة والمستلزمات اليومية)\n• قفل أمامي ذهبي مصقول وآمن\n• تقسيم داخلي مبطن مع جيب سحاب.',
    priceYer: 34000,
    compareAtPriceYer: 41000,
    stock: 9,
    lowStockThreshold: 3,
    hasVariants: false,
    isFeatured: true,
    imageUrl: '/demo-products/09-everyday-crossbody-bag.jpg',
  },
  {
    categorySlug: 'fashion-accessories',
    nameAr: 'طقم أناقة بارادايس المتكامل (3 قطع)',
    slug: 'paradise-signature-style-set',
    sku: 'DEMO-PRD-10',
    shortDescriptionAr: 'الساعة الكلاسيكية + النظارة المستقطبة + محفظة البطاقات في عرض واحد.',
    descriptionAr:
      'مجموعة متناغمة صممت لتكتمل إطلالتك بأسلوب بارادايس الموحد أو كهدية فاخرة لا تُنسى. تضم الساعة الكلاسيكية بالميناء الزيتوني، النظارة الرملية المستقطبة، ومحفظة الجلد الطبيعي.\n\n• توفير كبير مقارنة بالشراء المنفرد\n• تغليف هدايا فاخر متناسق بألوان الهوية.',
    priceYer: 62000,
    compareAtPriceYer: 71500,
    stock: 6,
    lowStockThreshold: 2,
    hasVariants: false,
    isFeatured: false,
    imageUrl: '/demo-products/10-paradise-style-set.jpg',
  },

  // ==================== التقنية والصوتيات ====================
  {
    categorySlug: 'tech-audio',
    nameAr: 'سماعة لاسلكية عازلة للضوضاء ANC',
    slug: 'sand-wireless-anc-headphones',
    sku: 'DEMO-PRD-11',
    shortDescriptionAr: 'لون رملي مطفي فاخر بمفصلات ذهبية، عزل نشط للضوضاء وبطارية حتى 40 ساعة.',
    descriptionAr:
      'استمتع بنقاء صوتي استثنائي وتصميم أنيق يلفت الأنظار. تأتي بوسائد أذن مريحة من الجلد الناعم للارتداء الطويل، مع تقنية العزل النشط للضوضاء (ANC) ومكالمات واضحة تماماً.\n\n• البطارية: حتى 40 ساعة تشغيل متواصل (شحن سريع USB-C)\n• الاتصال: Bluetooth 5.3 مستقر مع إمكانية الربط بجهازين\n• هيكل قابل للطي لسهولة الحمل في السفر.',
    priceYer: 45000,
    compareAtPriceYer: 54000,
    stock: 10,
    lowStockThreshold: 3,
    hasVariants: false,
    isFeatured: true,
    imageUrl: '/demo-products/11-sand-anc-headphones.jpg',
  },
  {
    categorySlug: 'tech-audio',
    nameAr: 'مكبر صوت بلوتوث زيتوني بإطار نحاسي',
    slug: 'olive-brass-bluetooth-speaker',
    sku: 'DEMO-PRD-12',
    shortDescriptionAr: 'هيكل معدني أنيق بصوت محيطي غني 360° ومقاومة لرذاذ الماء.',
    descriptionAr:
      'قطعة صوتية مدمجة تملأ غرفتك أو شرفتك بصوت نقي وعميق. مصنوعة من الألومنيوم المؤكسد باللون الزيتوني العميق مع شبكة علوية نحاسية ذهبية فاخرة.\n\n• صوت ستيريو متوازن بقدرة 18W مع جهير واضح\n• عمر بطارية يصل إلى 16 ساعة\n• تصميم مدمج وأنيق يناسب المكتب والرحلات.',
    priceYer: 29500,
    compareAtPriceYer: 35000,
    stock: 12,
    lowStockThreshold: 3,
    hasVariants: false,
    isFeatured: false,
    imageUrl: '/demo-products/12-olive-bluetooth-speaker.jpg',
  },

  // ==================== المنزل والضيافة ====================
  {
    categorySlug: 'home-living',
    nameAr: 'طقم فناجين قهوة مختصة سيراميك يدوي (3 قطع)',
    slug: 'handmade-ceramic-coffee-cups',
    sku: 'DEMO-PRD-13',
    shortDescriptionAr: 'فناجين خزفية منقّطة بلون رملي دافئ، مصممة خصيصاً لعشاق القهوة المختصة.',
    descriptionAr:
      'كل فنجان صُنع بعناية بلمسات يدوية فريدة تمنحه ملمساً دافئاً وشكلاً مريحاً في اليد. يحتفظ بدرجة حرارة القهوة ويضيف طابع المقهى الفاخر إلى منزلك.\n\n• السعة: 180 مل (مثالي للكورتادو، الفلات وايت، والقهوة المقطرة)\n• آمنة للغسالة والميكروويف\n• العدد: 3 فناجين متدرجة الانسيابية.',
    priceYer: 16500,
    compareAtPriceYer: null,
    stock: 16,
    lowStockThreshold: 4,
    hasVariants: false,
    isFeatured: false,
    imageUrl: '/demo-products/13-ceramic-coffee-cups.jpg',
  },
  {
    categorySlug: 'home-living',
    nameAr: 'شمعة عود وفانيليا في وعاء ترافرتين مخدّد',
    slug: 'travertine-oud-vanilla-candle',
    sku: 'DEMO-PRD-14',
    shortDescriptionAr: 'شمع صويا طبيعي داخل وعاء حجر ترافرتين منحوت بغطاء ذهبي مصقول.',
    descriptionAr:
      'تجمع بين عبق العود الهادئ ونعومة الفانيليا الدافئة لتملأ مساحتك بإحساس السكينة. وبعد انتهاء الشمع، يمكنك إعادة استخدام الوعاء الحجري المخدّد كقطعة ديكور فاخرة.\n\n• الوزن الصافي: 280 جم شمع صويا نباتي نظيف الاحتراق\n• مدة احتراق تقارب 55 ساعة\n• غطاء معدني ذهبي لحفظ العطر ومنع الغبار.',
    priceYer: 19500,
    compareAtPriceYer: 24000,
    stock: 13,
    lowStockThreshold: 4,
    hasVariants: false,
    isFeatured: true,
    imageUrl: '/demo-products/14-oud-vanilla-candle.jpg',
  },
  {
    categorySlug: 'home-living',
    nameAr: 'مصباح طاولة لاسلكي بإضاءة دافئة',
    slug: 'cordless-olive-table-lamp',
    sku: 'DEMO-PRD-15',
    shortDescriptionAr: 'تصميم معماري زيتوني مع تفاصيل ذهبية ولمس للتعتيم بـ 3 درجات إضاءة.',
    descriptionAr:
      'أضف إضاءة سينمائية دافئة لأي زاوية بدون أسلاك مزعجة. مصباح طاولة معدني أنيق باللون الزيتوني المطفي والذهب المصقول، يعمل بالبطارية القابلة لإعادة الشحن عبر USB-C.\n\n• 3 مستويات سطوع (ليلي دافئ / أجواء هادئة / قراءة مريحة)\n• بطارية تدوم من 10 إلى 30 ساعة حسب السطوع\n• مثالي لطاولات الطعام، غرف النوم، والمقاهي.',
    priceYer: 26000,
    compareAtPriceYer: 31000,
    stock: 11,
    lowStockThreshold: 3,
    hasVariants: false,
    isFeatured: false,
    imageUrl: '/demo-products/15-wireless-table-lamp.jpg',
  },
];
