import {
  useEffect,
  useState,
  type CSSProperties,
  type ChangeEvent,
} from 'react';
import './App.css';

type Page =
  | 'customer'
  | 'register'
  | 'partner'
  | 'partner-register'
  | 'admin'
  | 'home'
  | 'shop'
  | 'cart'
  | 'profile'
  | 'partner-home'
  | 'admin-home'
  | 'orders'
  | 'wallet'
  | 'topup';

type OptionGroup = {
  id: number;
  title: string;
  choices: string[];
  required?: boolean;
};

type Food = {
  id: number;
  name: string;
  price: number;
  description: string;
  image?: string;
  optionGroups?: OptionGroup[];
};

type Shop = {
  id: number;
  name: string;
  owner: string;
  email: string;
  password?: string;
  category: string;
  description: string;
  image?: string;
  approved: boolean;
  foods: Food[];
};

type CartItem = Food & {
  shopId: number;
  shopName: string;
  cartId: number;
  selectedOptions: { groupTitle: string; choice: string }[];
  note?: string;
  quantity: number;
};

type OrderStatus =
  | 'รอร้านยืนยัน'
  | 'กำลังเตรียมอาหาร'
  | 'พร้อมรับอาหาร'
  | 'รับอาหารแล้ว'
  | 'ยกเลิก';

type Order = {
  id: number;
  shopId: number;
  shopName: string;
  customerEmail: string;
  items: CartItem[];
  total: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  pickupAt?: string;
  refunded?: boolean;
};

type WalletTransaction = {
  id: number;
  type: 'เติมเงิน' | 'จ่ายเงิน' | 'คืนเงิน';
  amount: number;
  note: string;
  createdAt: string;
};

// อีเมลแอดมิน: เปลี่ยนข้อความในเครื่องหมายคำพูดเป็นอีเมลของคุณ
const ADMIN_ACCOUNTS = [
  {
    email: 'Meprom77@gmail.com',
    password: 'Admin03122554',
  },
  {
    email: 'nani@gmail.com',
    password: 'Admin09062554',
  },
  {
    email: 'toey@gmail.com',
    password: 'Admin17102554',
  },
];
// โหมดทดลองก่อนเชื่อม Supabase: บัญชีลูกค้าถูกเก็บแยกตามอีเมลในเบราว์เซอร์นี้
type LocalCustomerAccount = { email: string; password: string; name: string };
const CUSTOMER_ACCOUNTS_KEY = 'lunchrush_customer_accounts';

function readCustomerAccounts(): LocalCustomerAccount[] {
  try {
    const value = JSON.parse(localStorage.getItem(CUSTOMER_ACCOUNTS_KEY) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function profileStorageKey(email: string, field: 'name' | 'image' | 'theme') {
  return `lunchrush_profile_${field}_${email.trim().toLowerCase()}`;
}

const categories = [
  'ทั้งหมด',
  'ก๋วยเตี๋ยว',
  'อาหารจานเดียว',
  'เครื่องดื่ม',
  'สุขภาพ',
  'ผลไม้',
  'อาหารญี่ปุ่น',
  'อื่น ๆ',
];

const themes = [
  { name: 'ชมพู', color: '#e94b91', light: '#fff5f9' },
  { name: 'ม่วง', color: '#8b65c9', light: '#f7f3ff' },
  { name: 'ฟ้า', color: '#438bc9', light: '#f1f8ff' },
  { name: 'เขียว', color: '#429b78', light: '#f1faf5' },
  { name: 'ส้ม', color: '#e58a42', light: '#fff8f0' },
];

const inputBase: CSSProperties = {
  width: '100%',
  padding: '12px 14px',
  border: '1px solid #eadde3',
  borderRadius: 10,
  marginBottom: 12,
  boxSizing: 'border-box',
  fontSize: 14,
  outlineColor: '#e94b91',
};

export default function App() {
  const [page, setPage] = useState<Page>('customer');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');

  const [customerEmail, setCustomerEmail] = useState(
    localStorage.getItem('lunchrush_customer_email') || ''
  );
  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('lunchrush_orders') || '[]');
    } catch {
      return [];
    }
  });

  const [walletBalance, setWalletBalance] = useState(() => {
    const savedEmail = localStorage.getItem('lunchrush_customer_email') || '';
    try {
      const data = JSON.parse(
        localStorage.getItem(`lunchrush_wallet_${savedEmail}`) || '{}'
      );
      return Number(data.balance) || 0;
    } catch {
      return 0;
    }
  });
  const [walletTransactions, setWalletTransactions] = useState<
    WalletTransaction[]
  >(() => {
    const savedEmail = localStorage.getItem('lunchrush_customer_email') || '';
    try {
      const data = JSON.parse(
        localStorage.getItem(`lunchrush_wallet_${savedEmail}`) || '{}'
      );
      return Array.isArray(data.transactions) ? data.transactions : [];
    } catch {
      return [];
    }
  });
  const [topUpAmount, setTopUpAmount] = useState('25');
  const [pickupAt, setPickupAt] = useState(() => {
    const date = new Date(Date.now() + 30 * 60 * 1000);
    date.setMinutes(Math.ceil(date.getMinutes() / 5) * 5, 0, 0);
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  });

  const [shops, setShops] = useState<Shop[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('lunchrush_shops') || '[]');
    } catch {
      return [];
    }
  });

  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null);
  const [currentShopId, setCurrentShopId] = useState<number | null>(null);

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ทั้งหมด');

  const [profileName, setProfileName] = useState(() => {
    const savedEmail = (localStorage.getItem('lunchrush_customer_email') || '').trim().toLowerCase();
    if (!savedEmail) return '';
    return localStorage.getItem(profileStorageKey(savedEmail, 'name')) || '';
  });
  const [profileImage, setProfileImage] = useState(() => {
    const savedEmail = (localStorage.getItem('lunchrush_customer_email') || '').trim().toLowerCase();
    if (!savedEmail) return '';
    return localStorage.getItem(profileStorageKey(savedEmail, 'image')) || '';
  });
  const [themeIndex, setThemeIndex] = useState(() => {
    const savedEmail = (localStorage.getItem('lunchrush_customer_email') || '').trim().toLowerCase();
    const saved = Number(savedEmail ? localStorage.getItem(profileStorageKey(savedEmail, 'theme')) || '0' : '0');
    return saved >= 0 && saved < themes.length ? saved : 0;
  });

  // ควบคุมการเปิด/ปิดส่วนแก้ไขโปรไฟล์
  const [editingProfile, setEditingProfile] = useState(false);
  const [showThemes, setShowThemes] = useState(false);
  const [newProfileName, setNewProfileName] = useState(profileName);

  const [partnerOwner, setPartnerOwner] = useState('');
  const [partnerShopName, setPartnerShopName] = useState('');
  const [partnerCategory, setPartnerCategory] = useState('อาหารจานเดียว');
  const [partnerDescription, setPartnerDescription] = useState('');

  const [foodName, setFoodName] = useState('');
  const [foodPrice, setFoodPrice] = useState('');
  const [foodDescription, setFoodDescription] = useState('');
  const [foodImage, setFoodImage] = useState('');
  const [editingFoodId, setEditingFoodId] = useState<number | null>(null);
  const [shopImage, setShopImage] = useState('');
  const [shopNameDraft, setShopNameDraft] = useState('');
  const [shopDescriptionDraft, setShopDescriptionDraft] = useState('');
  const [partnerTab, setPartnerTab] = useState<'orders' | 'menu' | 'income' | 'profile'>('orders');
  const [optionGroups, setOptionGroups] = useState<OptionGroup[]>([]);
  const [optionGroupTitle, setOptionGroupTitle] = useState('');
  const [optionGroupChoices, setOptionGroupChoices] = useState<string[]>([
    '',
    '',
  ]);
  const [optionGroupRequired, setOptionGroupRequired] = useState(true);
  const [customizingFood, setCustomizingFood] = useState<Food | null>(null);
  const [optionSelections, setOptionSelections] = useState<
    Record<number, string>
  >({});
  const [customFoodNote, setCustomFoodNote] = useState('');
  const [customFoodQuantity, setCustomFoodQuantity] = useState(1);

  const theme = themes[themeIndex];

  useEffect(() => {
    localStorage.setItem('lunchrush_shops', JSON.stringify(shops));
  }, [shops]);

  useEffect(() => {
    localStorage.setItem('lunchrush_orders', JSON.stringify(orders));
  }, [orders]);

  useEffect(() => {
    if (customerEmail) {
      localStorage.setItem('lunchrush_customer_email', customerEmail);
    }
  }, [customerEmail]);

  // โหลดกระเป๋าเงินของบัญชีที่กำลังเข้าสู่ระบบ เพื่อไม่ใช้ยอดของบัญชีก่อนหน้า
  useEffect(() => {
    if (!customerEmail) {
      setWalletBalance(0);
      setWalletTransactions([]);
      return;
    }
    try {
      const data = JSON.parse(
        localStorage.getItem(`lunchrush_wallet_${customerEmail}`) || '{}'
      );
      setWalletBalance(Number(data.balance) || 0);
      setWalletTransactions(
        Array.isArray(data.transactions) ? data.transactions : []
      );
    } catch {
      setWalletBalance(0);
      setWalletTransactions([]);
    }
  }, [customerEmail]);

  useEffect(() => {
    if (customerEmail && profileName) {
      localStorage.setItem(profileStorageKey(customerEmail, 'name'), profileName);
    }
  }, [customerEmail, profileName]);

  useEffect(() => {
    if (customerEmail) {
      localStorage.setItem(profileStorageKey(customerEmail, 'theme'), String(themeIndex));
    }
  }, [customerEmail, themeIndex]);

  const approvedShops = shops.filter((shop) => shop.approved);
  const pendingShops = shops.filter((shop) => !shop.approved);

  const currentShop = shops.find((shop) => shop.id === currentShopId) || null;

  const filteredShops = approvedShops.filter((shop) => {
    const matchesSearch =
      shop.name.toLowerCase().includes(search.toLowerCase()) ||
      shop.foods.some((food) =>
        food.name.toLowerCase().includes(search.toLowerCase())
      );

    const matchesCategory =
      category === 'ทั้งหมด' || shop.category === category;

    return matchesSearch && matchesCategory;
  });

  const total = cart.reduce(
    (sum, item) => sum + item.price * (item.quantity || 1),
    0
  );

  const buttonStyle: CSSProperties = {
    width: '100%',
    padding: 12,
    border: 'none',
    borderRadius: 10,
    background: theme.color,
    color: 'white',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  };

  const outlineButton: CSSProperties = {
    ...buttonStyle,
    background: 'white',
    color: theme.color,
    border: `1px solid ${theme.color}`,
  };

  const cardStyle: CSSProperties = {
    background: 'white',
    borderRadius: 16,
    padding: 18,
    marginBottom: 14,
    boxShadow: '0 3px 14px #00000008',
  };

  const linkStyle: CSSProperties = {
    color: theme.color,
    fontWeight: 600,
    cursor: 'pointer',
  };

  const inputStyle: CSSProperties = {
    ...inputBase,
    outlineColor: theme.color,
  };

  function loginCustomer() {
    if (!email.trim() || !password.trim()) {
      alert('กรุณากรอกอีเมลและรหัสผ่าน');
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const account = readCustomerAccounts().find(
      (item) => item.email === normalizedEmail
    );

    if (!account) {
      alert('ยังไม่พบบัญชีอีเมลนี้ กรุณาสมัครสมาชิกก่อนเข้าสู่ระบบ');
      setPage('register');
      return;
    }

    if (account.password !== password) {
      alert('รหัสผ่านไม่ถูกต้อง');
      return;
    }

    setCustomerEmail(normalizedEmail);
    localStorage.setItem('lunchrush_customer_email', normalizedEmail);

    const savedName =
      localStorage.getItem(profileStorageKey(normalizedEmail, 'name')) || account.name;
    const savedImage =
      localStorage.getItem(profileStorageKey(normalizedEmail, 'image')) || '';
    const savedTheme = Number(
      localStorage.getItem(profileStorageKey(normalizedEmail, 'theme')) || '0'
    );

    setProfileName(savedName);
    setNewProfileName(savedName);
    setProfileImage(savedImage);
    setThemeIndex(savedTheme >= 0 && savedTheme < themes.length ? savedTheme : 0);
    setCart([]);

    try {
      const wallet = JSON.parse(
        localStorage.getItem(`lunchrush_wallet_${normalizedEmail}`) || '{}'
      );
      setWalletBalance(Number(wallet.balance) || 0);
      setWalletTransactions(
        Array.isArray(wallet.transactions) ? wallet.transactions : []
      );
    } catch {
      setWalletBalance(0);
      setWalletTransactions([]);
    }

    setPage('home');
  }

  function loginPartner() {
    if (!email.trim() || !password.trim()) {
      alert('กรุณากรอกอีเมลและรหัสผ่าน');
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const shop = shops.find(
      (item) => item.email.trim().toLowerCase() === normalizedEmail
    );

    if (!shop) {
      alert('ไม่พบร้านค้าที่ใช้อีเมลนี้ กรุณาสมัครร้านค้าก่อน');
      return;
    }

    if (shop.password !== password) {
      alert(
        'รหัสผ่านร้านค้าไม่ถูกต้อง หากเป็นร้านที่สร้างไว้ก่อนอัปเดต กรุณาลบร้านเดิมแล้วสมัครใหม่'
      );
      return;
    }

    if (!shop.approved) {
      alert('ร้านค้าของคุณกำลังรอแอดมินอนุมัติ');
      return;
    }

    setCurrentShopId(shop.id);
    setShopImage(shop.image || '');
    setShopNameDraft(shop.name);
    setShopDescriptionDraft(shop.description || '');
    setPartnerTab('orders');
    setPage('partner-home');
  }

  function loginAdmin() {
    if (!email.trim() || !password.trim()) {
      alert('กรุณากรอกอีเมลและรหัสผ่าน');
      return;
    }
  
    const account = ADMIN_ACCOUNTS.find(
      (admin) =>
        admin.email.toLowerCase() === email.trim().toLowerCase() &&
        admin.password === password
    );
  
    if (!account) {
      alert('อีเมลหรือรหัสผ่านแอดมินไม่ถูกต้อง');
      return;
    }
  
    setPage('admin-home');
  }

  function registerPartner() {
    if (
      !partnerOwner.trim() ||
      !partnerShopName.trim() ||
      !email.trim() ||
      !password.trim()
    ) {
      alert('กรุณากรอกข้อมูลให้ครบ');
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (
      shops.some((shop) => shop.email.trim().toLowerCase() === normalizedEmail)
    ) {
      alert('อีเมลนี้มีร้านค้าอยู่แล้ว');
      return;
    }

    const newShop: Shop = {
      id: Date.now(),
      name: partnerShopName.trim(),
      owner: partnerOwner.trim(),
      email: normalizedEmail,
      password,
      category: partnerCategory,
      description: partnerDescription.trim() || 'ร้านอาหาร',
      image: '',
      approved: false,
      foods: [],
    };

    setShops((previous) => [...previous, newShop]);
    setPartnerOwner('');
    setPartnerShopName('');
    setPartnerDescription('');
    setPassword('');

    alert('ส่งใบสมัครแล้ว กรุณารอแอดมินอนุมัติ');
    setPage('partner');
  }

  function approveShop(id: number) {
    setShops((previous) =>
      previous.map((shop) =>
        shop.id === id ? { ...shop, approved: true } : shop
      )
    );
  }

  function rejectShop(id: number) {
    if (!confirm('ต้องการลบร้านที่ยังไม่อนุมัตินี้ใช่ไหม?')) return;
    setShops((previous) => previous.filter((shop) => shop.id !== id));
  }

  function deleteShop(shopId: number) {
    const shop = shops.find((item) => item.id === shopId);
    if (!shop) return;
    if (
      !confirm(
        `ต้องการลบร้าน “${shop.name}” ใช่ไหม? เมนูของร้านและรายการในตะกร้าที่มาจากร้านนี้จะถูกลบด้วย`
      )
    )
      return;
    setShops((previous) => previous.filter((item) => item.id !== shopId));
    setCart((previous) => previous.filter((item) => item.shopId !== shopId));
    if (selectedShop?.id === shopId) setSelectedShop(null);
    if (currentShopId === shopId) {
      setCurrentShopId(null);
      setPage('customer');
    }
  }

  function addOptionGroup() {
    const title = optionGroupTitle.trim();
    const choices = optionGroupChoices
      .map((item) => item.trim())
      .filter(Boolean);
    if (!title || choices.length === 0) {
      alert('กรุณาใส่ชื่อหัวข้อและตัวเลือกอย่างน้อย 1 รายการ');
      return;
    }
    if (
      optionGroups.some(
        (group) => group.title.trim().toLowerCase() === title.toLowerCase()
      )
    ) {
      alert('มีหัวข้อนี้แล้ว กรุณาตั้งชื่อคำถามให้แตกต่างกัน');
      return;
    }
    setOptionGroups((previous) => [
      ...previous,
      {
        id: Date.now() + Math.random(),
        title,
        choices,
        required: optionGroupRequired,
      },
    ]);
    setOptionGroupTitle('');
    setOptionGroupChoices(['', '']);
    setOptionGroupRequired(true);
  }

  function changeFoodImage(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('กรุณาเลือกไฟล์รูปภาพ');
      input.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => {
      alert('อ่านไฟล์รูปไม่สำเร็จ กรุณาลองใหม่');
      input.value = '';
    };
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => {
        alert('เปิดรูปภาพไม่สำเร็จ กรุณาเลือกรูปอื่น');
        input.value = '';
      };
      image.onload = () => {
        // ลดขนาดรูปและบีบอัดก่อนเก็บใน Local Storage
        const maxSize = 640;
        const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');
        if (!context) {
          alert('ไม่สามารถประมวลผลรูปภาพได้');
          input.value = '';
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        setFoodImage(canvas.toDataURL('image/jpeg', 0.72));
        input.value = '';
      };
      image.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  function addFood() {
    if (!currentShop || !foodName.trim() || !foodPrice.trim()) {
      alert('กรุณากรอกชื่อเมนูและราคา');
      return;
    }

    const price = Number(foodPrice);
    if (!Number.isFinite(price) || price <= 0) {
      alert('กรุณากรอกราคาให้ถูกต้อง');
      return;
    }

    const food: Food = {
      id: editingFoodId ?? Date.now(),
      name: foodName.trim(),
      price,
      description: foodDescription.trim(),
      image: foodImage || '',
      optionGroups: optionGroups.map((group) => ({
        ...group,
        choices: [...group.choices],
      })),
    };

    setShops((previous) =>
      previous.map((shop) =>
        shop.id === currentShop.id
          ? { ...shop, foods: editingFoodId === null ? [...shop.foods, food] : shop.foods.map((item) => item.id === editingFoodId ? food : item) }
          : shop
      )
    );

    setFoodName('');
    setFoodPrice('');
    setFoodDescription('');
    setFoodImage('');
    setEditingFoodId(null);
    setOptionGroups([]);
    setOptionGroupTitle('');
    setOptionGroupChoices(['', '']);
    alert(editingFoodId === null ? 'เพิ่มเมนูเรียบร้อยแล้ว' : 'บันทึกการแก้ไขเมนูแล้ว');
  }

  function editFood(food: Food) {
    setEditingFoodId(food.id);
    setFoodName(food.name);
    setFoodPrice(String(food.price));
    setFoodDescription(food.description || '');
    setFoodImage(food.image || '');
    setOptionGroups((food.optionGroups || []).map((group) => ({ ...group, choices: [...group.choices] })));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function saveShopProfile() {
    if (!currentShop || !shopNameDraft.trim()) {
      alert('กรุณากรอกชื่อร้าน');
      return;
    }
    setShops((previous) => previous.map((shop) => shop.id === currentShop.id ? { ...shop, name: shopNameDraft.trim(), description: shopDescriptionDraft.trim(), image: shopImage } : shop));
    alert('บันทึกโปรไฟล์ร้านแล้ว');
  }

  function changeShopImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { alert('กรุณาเลือกไฟล์รูปภาพ'); return; }
    const reader = new FileReader();
    reader.onload = () => setShopImage(String(reader.result || ''));
    reader.onerror = () => alert('อ่านรูปภาพไม่สำเร็จ');
    reader.readAsDataURL(file);
    event.currentTarget.value = '';
  }

  function deleteFood(foodId: number) {
    if (!currentShop) return;

    setShops((previous) =>
      previous.map((shop) =>
        shop.id === currentShop.id
          ? { ...shop, foods: shop.foods.filter((food) => food.id !== foodId) }
          : shop
      )
    );
  }

  function addToCart(
    food: Food,
    shop: Shop,
    selectedOptions: { groupTitle: string; choice: string }[] = [],
    note = '',
    quantity = 1
  ) {
    setCart((previous) => [
      ...previous,
      {
        ...food,
        shopId: shop.id,
        shopName: shop.name,
        cartId: Date.now() + Math.random(),
        selectedOptions,
        note,
        quantity,
      },
    ]);
    setCustomizingFood(null);
    setOptionSelections({});
    setCustomFoodNote('');
    setCustomFoodQuantity(1);
    alert('เพิ่มลงตะกร้าแล้ว');
  }

  function startCustomizeFood(food: Food, shop: Shop) {
    const groups = food.optionGroups || [];
    if (groups.length === 0) {
      addToCart(food, shop);
      return;
    }
    setCustomizingFood(food);
    setOptionSelections(
      Object.fromEntries(groups.map((group) => [group.id, '']))
    );
    setCustomFoodNote('');
    setCustomFoodQuantity(1);
  }

  function confirmCustomizedFood(shop: Shop) {
    if (!customizingFood) return;
    const groups = customizingFood.optionGroups || [];
    const missingRequired = groups.find(
      (group) => group.required !== false && !optionSelections[group.id]
    );
    if (missingRequired) {
      alert(`กรุณาเลือกตัวเลือกในหัวข้อ “${missingRequired.title}”`);
      return;
    }
    const selected = groups
      .map((group) => ({
        groupTitle: group.title,
        choice: optionSelections[group.id] || '',
      }))
      .filter((item) => item.choice);
    addToCart(
      customizingFood,
      shop,
      selected,
      customFoodNote.trim(),
      customFoodQuantity
    );
  }

  function topUpWallet() {
    if (!customerEmail) {
      alert('กรุณาเข้าสู่ระบบลูกค้าก่อน');
      setPage('customer');
      return;
    }
    const amount = Number(topUpAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10000) {
      alert('กรุณากรอกจำนวนเงินตั้งแต่ 1 ถึง 10,000 บาท');
      return;
    }

    // โหมดทดลอง: เพิ่มยอดในเครื่องนี้เท่านั้น ยังไม่ใช่การรับชำระเงินจริง
    const transaction: WalletTransaction = {
      id: Date.now(),
      type: 'เติมเงิน',
      amount,
      note: 'เติมเงิน',
      createdAt: new Date().toISOString(),
    };
    const nextBalance = walletBalance + amount;
    const nextTransactions = [transaction, ...walletTransactions];
    setWalletBalance(nextBalance);
    setWalletTransactions(nextTransactions);
    localStorage.setItem(
      `lunchrush_wallet_${customerEmail}`,
      JSON.stringify({ balance: nextBalance, transactions: nextTransactions })
    );

    setTopUpAmount('25');
    alert(
      `เพิ่มเงิน ${amount.toLocaleString(
        'th-TH'
      )} บาทเข้ากระเป๋า LunchRush แล้ว`
    );
    setPage('wallet');
  }

  function placeCustomizedOrder(shop: Shop) {
    if (!customizingFood || !customerEmail) { alert('กรุณาเข้าสู่ระบบลูกค้าก่อนสั่งอาหาร'); setPage('customer'); return; }
    const groups = customizingFood.optionGroups || [];
    const missing = groups.find((group) => group.required !== false && !optionSelections[group.id]);
    if (missing) { alert(`กรุณาเลือกตัวเลือกในหัวข้อ “${missing.title}”`); return; }
    const amount = customizingFood.price * customFoodQuantity;
    if (walletBalance < amount) { alert(`ยอดเงินไม่พอ ต้องใช้ ${amount} บาท แต่มี ${walletBalance} บาท กรุณาเติมเงินก่อน`); setPage('wallet'); return; }
    if (!pickupAt || new Date(pickupAt).getTime() <= Date.now()) { alert('กรุณาตั้งเวลารับอาหารล่วงหน้าอย่างน้อย 5 นาที'); return; }
    const now = new Date().toISOString();
    const selected = groups.map((group) => ({ groupTitle: group.title, choice: optionSelections[group.id] || '' })).filter((item) => item.choice);
    const item: CartItem = { ...customizingFood, shopId: shop.id, shopName: shop.name, cartId: Date.now(), selectedOptions: selected, note: customFoodNote.trim(), quantity: customFoodQuantity };
    const order: Order = { id: Date.now() + Math.floor(Math.random() * 10000), shopId: shop.id, shopName: shop.name, customerEmail, items: [item], total: amount, status: 'รอร้านยืนยัน', createdAt: now, updatedAt: now, pickupAt: new Date(pickupAt).toISOString() };
    const nextBalance = walletBalance - amount;
    const transaction: WalletTransaction = { id: Date.now() + 1, type: 'จ่ายเงิน', amount, note: `สั่งอาหารจาก ${shop.name}`, createdAt: now };
    const nextTransactions = [transaction, ...walletTransactions];
    setWalletBalance(nextBalance); setWalletTransactions(nextTransactions);
    localStorage.setItem(`lunchrush_wallet_${customerEmail}`, JSON.stringify({ balance: nextBalance, transactions: nextTransactions }));
    setOrders((previous) => [order, ...previous]);
    setCustomizingFood(null); setOptionSelections({}); setCustomFoodNote(''); setCustomFoodQuantity(1);
    alert(`สั่งซื้อสำเร็จ หักเงินทดลอง ${amount.toLocaleString('th-TH')} บาทแล้ว`);
    setPage('orders');
  }

  function checkoutOrder() {
    if (!customerEmail) {
      alert('กรุณาเข้าสู่ระบบลูกค้าก่อนสั่งอาหาร');
      setPage('customer');
      return;
    }
    if (!Array.isArray(cart) || cart.length === 0) {
      alert('ยังไม่มีสินค้าในตะกร้า');
      return;
    }

    // คำนวณใหม่จากรายการจริง ป้องกันยอดรวมค้างหรือเป็น NaN
    const orderTotal = cart.reduce((sum, item) => {
      const price = Number(item.price);
      const quantity = Math.max(1, Number(item.quantity) || 1);
      return sum + (Number.isFinite(price) && price >= 0 ? price * quantity : 0);
    }, 0);
    if (!Number.isFinite(orderTotal) || orderTotal <= 0) {
      alert('ไม่สามารถคำนวณยอดสั่งซื้อได้ กรุณาลบรายการแล้วเพิ่มเมนูใหม่');
      return;
    }

    // อ่านยอดล่าสุดจากเครื่องอีกครั้ง เพื่อไม่ใช้ยอดเงินเก่าที่ค้างใน state
    let savedWallet: { balance?: number; transactions?: WalletTransaction[] } = {};
    try {
      savedWallet = JSON.parse(localStorage.getItem(`lunchrush_wallet_${customerEmail}`) || '{}');
    } catch {
      alert('อ่านข้อมูลกระเป๋าเงินไม่สำเร็จ กรุณาเข้าสู่ระบบใหม่');
      return;
    }
    const currentBalance = Number(savedWallet.balance ?? walletBalance) || 0;
    const currentTransactions = Array.isArray(savedWallet.transactions)
      ? savedWallet.transactions
      : walletTransactions;
    if (currentBalance < orderTotal) {
      alert(`ยอดเงินไม่เพียงพอ\nยอดที่ต้องจ่าย ${orderTotal.toLocaleString('th-TH')} บาท\nยอดคงเหลือ ${currentBalance.toLocaleString('th-TH')} บาท\nกรุณาเติมเงินก่อนสั่งอาหาร`);
      setWalletBalance(currentBalance);
      setPage('wallet');
      return;
    }

    // ถ้าเวลารับเดิมหมดอายุ ให้กำหนดเวลาใหม่ล่วงหน้า 30 นาทีโดยอัตโนมัติ
    const nowDate = new Date();
    const pickupDate = pickupAt && new Date(pickupAt).getTime() > nowDate.getTime()
      ? new Date(pickupAt)
      : new Date(nowDate.getTime() + 30 * 60 * 1000);
    const pickupISO = pickupDate.toISOString();
    const now = nowDate.toISOString();

    const grouped = new Map<number, CartItem[]>();
    cart.forEach((item) => {
      const existing = grouped.get(item.shopId) || [];
      grouped.set(item.shopId, [...existing, item]);
    });
    const newOrders: Order[] = Array.from(grouped.entries()).map(([shopId, items]) => ({
      id: Date.now() + Math.floor(Math.random() * 100000),
      shopId,
      shopName: items[0]?.shopName || 'ร้านค้า',
      customerEmail,
      items,
      total: items.reduce((sum, item) => sum + Number(item.price) * Math.max(1, Number(item.quantity) || 1), 0),
      status: 'รอร้านยืนยัน',
      createdAt: now,
      updatedAt: now,
      pickupAt: pickupISO,
    }));

    const nextBalance = currentBalance - orderTotal;
    const paymentTransaction: WalletTransaction = {
      id: Date.now() + 1,
      type: 'จ่ายเงิน',
      amount: orderTotal,
      note: `ชำระค่าอาหาร ${newOrders.length} ร้าน · ${newOrders.map((order) => order.shopName).join(', ')}`,
      createdAt: now,
    };
    const nextTransactions = [paymentTransaction, ...currentTransactions];
    const nextOrders = [...newOrders, ...orders];

    // บันทึกข้อมูลให้สำเร็จก่อนจึงล้างตะกร้าและแสดงว่าสั่งซื้อแล้ว
    try {
      localStorage.setItem(`lunchrush_wallet_${customerEmail}`, JSON.stringify({ balance: nextBalance, transactions: nextTransactions }));
      localStorage.setItem('lunchrush_orders', JSON.stringify(nextOrders));
    } catch {
      alert('บันทึกคำสั่งซื้อไม่สำเร็จ พื้นที่จัดเก็บอาจเต็ม กรุณาลองใหม่');
      return;
    }

    setWalletBalance(nextBalance);
    setWalletTransactions(nextTransactions);
    setOrders(nextOrders);
    setCart([]);
    alert(`สั่งซื้อสำเร็จ! ชำระเงินทดลอง ${orderTotal.toLocaleString('th-TH')} บาทแล้ว`);
    setPage('orders');
  }

  function updateOrderStatus(orderId: number, status: OrderStatus) {
    const targetOrder = orders.find((order) => order.id === orderId);
    if (!targetOrder) return;

    // คืนเงินอัตโนมัติเมื่อร้านยกเลิก และป้องกันการคืนเงินซ้ำ
    if (
      status === 'ยกเลิก' &&
      targetOrder.status !== 'ยกเลิก' &&
      !targetOrder.refunded
    ) {
      const transaction: WalletTransaction = {
        id: Date.now() + 2,
        type: 'คืนเงิน',
        amount: targetOrder.total,
        note: `คืนเงินจากการยกเลิกออเดอร์ #${String(targetOrder.id).slice(
          -7
        )} (${targetOrder.shopName})`,
        createdAt: new Date().toISOString(),
      };
      try {
        const data = JSON.parse(
          localStorage.getItem(
            `lunchrush_wallet_${targetOrder.customerEmail}`
          ) || '{}'
        );
        const balance = Number(data.balance) || 0;
        const transactions = Array.isArray(data.transactions)
          ? data.transactions
          : [];
        const nextBalance = balance + targetOrder.total;
        const nextTransactions = [transaction, ...transactions];
        localStorage.setItem(
          `lunchrush_wallet_${targetOrder.customerEmail}`,
          JSON.stringify({
            balance: nextBalance,
            transactions: nextTransactions,
          })
        );
        if (targetOrder.customerEmail === customerEmail) {
          setWalletBalance(nextBalance);
          setWalletTransactions(nextTransactions);
        }
      } catch {
        alert('ไม่สามารถบันทึกการคืนเงินได้ กรุณาลองอีกครั้ง');
        return;
      }
      setOrders((previous) =>
        previous.map((order) =>
          order.id === orderId
            ? {
                ...order,
                status,
                refunded: true,
                updatedAt: new Date().toISOString(),
              }
            : order
        )
      );
      alert(
        `ยกเลิกออเดอร์แล้ว และคืนเงินทดลอง ${targetOrder.total.toLocaleString(
          'th-TH'
        )} บาทเข้ากระเป๋าลูกค้าแล้ว`
      );
      return;
    }

    setOrders((previous) =>
      previous.map((order) =>
        order.id === orderId
          ? { ...order, status, updatedAt: new Date().toISOString() }
          : order
      )
    );
  }

  function saveProfile() {
    if (!newProfileName.trim()) {
      alert('กรุณากรอกชื่อ');
      return;
    }
    setProfileName(newProfileName.trim());
    setEditingProfile(false);
    alert('บันทึกโปรไฟล์เรียบร้อยแล้ว');
  }

  function changeProfileImage(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      alert('กรุณาเลือกไฟล์รูปภาพ');
      input.value = '';
      return;
    }

    // ย่อและบีบอัดรูปก่อนบันทึก เพื่อป้องกันรูปใหญ่จนพื้นที่ localStorage เต็ม
    const reader = new FileReader();
    reader.onerror = () => {
      alert('อ่านไฟล์รูปไม่สำเร็จ กรุณาลองเลือกรูปใหม่');
      input.value = '';
    };
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => {
        alert('เปิดรูปภาพไม่สำเร็จ กรุณาเลือกรูปอื่น');
        input.value = '';
      };
      image.onload = () => {
        const maxSize = 480;
        const scale = Math.min(
          1,
          maxSize / Math.max(image.width, image.height)
        );
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        const context = canvas.getContext('2d');

        if (!context) {
          alert('ไม่สามารถประมวลผลรูปภาพได้');
          return;
        }

        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const result = canvas.toDataURL('image/jpeg', 0.78);

        try {
          localStorage.setItem(profileStorageKey(customerEmail, 'image'), result);
          setProfileImage(result);
          alert('บันทึกรูปโปรไฟล์แล้ว');
        } catch {
          alert(
            'บันทึกรูปไม่สำเร็จ พื้นที่จัดเก็บของเบราว์เซอร์อาจเต็ม กรุณาลองเลือกรูปที่เล็กลง'
          );
        }
        input.value = '';
      };
      image.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  }

  function logout() {
    setEmail('');
    setPassword('');
    setCurrentShopId(null);
    setCustomerEmail('');
    setProfileName('');
    setNewProfileName('');
    setProfileImage('');
    setThemeIndex(0);
    setWalletBalance(0);
    setWalletTransactions([]);
    setCart([]);
    localStorage.removeItem('lunchrush_customer_email');
    setPage('customer');
  }

  function pageTitle(title: string, subtitle?: string) {
    return (
      <div style={{ marginBottom: 22 }}>
        <h2 style={{ margin: '0 0 6px', fontSize: 22 }}>{title}</h2>
        {subtitle && (
          <p style={{ margin: 0, color: '#999', fontSize: 13 }}>{subtitle}</p>
        )}
      </div>
    );
  }

  const isLoginPage = [
    'customer',
    'register',
    'partner',
    'partner-register',
    'admin',
  ].includes(page);

  const showBottomNav = [
    'home',
    'shop',
    'cart',
    'orders',
    'profile',
    'wallet',
  ].includes(page);

  return (
    <div
      className="lunchrush-app"
      style={{
        minHeight: '100vh',
        background: theme.light,
        color: '#333',
        fontFamily: 'Arial, sans-serif',
        // เว้นพื้นที่ด้านล่างให้เนื้อหาไม่ถูกแถบเมนู fixed บัง
        paddingBottom: showBottomNav
          ? 'calc(100px + env(safe-area-inset-bottom))'
          : 0,
        boxSizing: 'border-box',
        width: '100%',
        overflowX: 'hidden',
      }}
    >
      {/* LOGIN */}
      {isLoginPage && (
        <div
          className="auth-screen"
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
            boxSizing: 'border-box',
          }}
        >
          <div style={{ width: '100%', maxWidth: 410 }}>
            <div
              style={{
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                marginBottom: 30,
                padding: '22px 0 10px',
                gap: 0,
                isolation: 'isolate',
              }}
            >
              <button
                type="button"
                aria-label="เปิดหน้าเข้าสู่ระบบแอดมิน"
                onClick={() => {
                  setEmail('');
                  setPassword('');
                  setPage('admin');
                }}
                style={{
                  width: 88,
                  height: 88,
                  minWidth: 88,
                  minHeight: 88,
                  flex: '0 0 88px',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 50,
                  lineHeight: 1,
                  margin: '0 0 18px',
                  padding: 0,
                  border: '1px solid #f3dce7',
                  borderRadius: 24,
                  background: 'white',
                  boxShadow: '0 6px 20px #0000000c',
                  cursor: 'pointer',
                  boxSizing: 'border-box',
                }}
              >
                🍱
              </button>
              <h1
                style={{
                  display: 'block',
                  width: '100%',
                  color: theme.color,
                  fontSize: 31,
                  fontWeight: 800,
                  lineHeight: 1.45,
                  letterSpacing: '-0.4px',
                  margin: '0 0 9px',
                  padding: '0 0 2px',
                  position: 'static',
                }}
              >
                LunchRush
              </h1>
              <p
                style={{
                  display: 'block',
                  width: '100%',
                  color: '#999',
                  fontSize: 13,
                  lineHeight: 1.7,
                  margin: 0,
                  padding: 0,
                }}
              >
                สั่งง่าย รับไว ไม่ต้องต่อคิว
              </p>
            </div>

            <div style={{ ...cardStyle, padding: 25 }}>
              {page === 'customer' && (
                <>
                  <h2 style={{ textAlign: 'center', fontSize: 21 }}>
                    เข้าสู่ระบบลูกค้า
                  </h2>
                  <input
                    style={inputStyle}
                    placeholder="อีเมล"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <input
                    style={inputStyle}
                    placeholder="รหัสผ่าน"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button style={buttonStyle} onClick={loginCustomer}>
                    เข้าสู่ระบบ
                  </button>
                  <p
                    style={{ textAlign: 'center', fontSize: 13, color: '#888' }}
                  >
                    ยังไม่มีบัญชี?{' '}
                    <span style={linkStyle} onClick={() => setPage('register')}>
                      สมัครสมาชิก
                    </span>
                  </p>
                  <hr
                    style={{
                      border: 0,
                      borderTop: '1px solid #eee',
                      margin: '22px 0',
                    }}
                  />
                  <p
                    style={{ textAlign: 'center', fontSize: 13, color: '#777' }}
                  >
                    สำหรับร้านค้า
                  </p>
                  <button
                    style={outlineButton}
                    onClick={() => setPage('partner-register')}
                  >
                    สมัครเป็นพาร์ตเนอร์ร้านค้า
                  </button>
                  <p
                    style={{ textAlign: 'center', fontSize: 13, color: '#888' }}
                  >
                    มีบัญชีร้านค้าแล้ว?{' '}
                    <span style={linkStyle} onClick={() => setPage('partner')}>
                      เข้าสู่ระบบ
                    </span>
                  </p>
                </>
              )}

              {page === 'register' && (
                <>
                  <h2 style={{ fontSize: 21 }}>สมัครสมาชิก</h2>
                  <input
                    style={inputStyle}
                    placeholder="ชื่อ-นามสกุล"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                  <input
                    style={inputStyle}
                    placeholder="อีเมล"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <input
                    style={inputStyle}
                    placeholder="รหัสผ่าน"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    style={buttonStyle}
                    onClick={() => {
                      if (!name.trim() || !email.trim() || !password.trim()) {
                        alert('กรุณากรอกข้อมูลให้ครบ');
                        return;
                      }
                      const normalizedEmail = email.trim().toLowerCase();
                      const accounts = readCustomerAccounts();
                      if (accounts.some((account) => account.email === normalizedEmail)) {
                        alert('อีเมลนี้สมัครสมาชิกไว้แล้ว กรุณาเข้าสู่ระบบ');
                        setPage('customer');
                        return;
                      }
                      accounts.push({
                        email: normalizedEmail,
                        password,
                        name: name.trim(),
                      });
                      localStorage.setItem(CUSTOMER_ACCOUNTS_KEY, JSON.stringify(accounts));
                      setCustomerEmail(normalizedEmail);
                      localStorage.setItem('lunchrush_customer_email', normalizedEmail);
                      localStorage.setItem(profileStorageKey(normalizedEmail, 'name'), name.trim());
                      localStorage.setItem(profileStorageKey(normalizedEmail, 'image'), '');
                      localStorage.setItem(profileStorageKey(normalizedEmail, 'theme'), '0');
                      setProfileName(name.trim());
                      setNewProfileName(name.trim());
                      setProfileImage('');
                      setThemeIndex(0);
                      setCart([]);
                      // โหลดกระเป๋าของบัญชีนี้ ถ้ายังไม่มีให้เริ่มที่ 0 บาท
                      try {
                        const savedWallet = JSON.parse(
                          localStorage.getItem(
                            `lunchrush_wallet_${normalizedEmail}`
                          ) || '{}'
                        );
                        setWalletBalance(Number(savedWallet.balance) || 0);
                        setWalletTransactions(
                          Array.isArray(savedWallet.transactions)
                            ? savedWallet.transactions
                            : []
                        );
                      } catch {
                        setWalletBalance(0);
                        setWalletTransactions([]);
                      }
                      setPage('home');
                    }}
                  >
                    สมัครสมาชิก
                  </button>
                  <p
                    style={{ ...linkStyle, textAlign: 'center' }}
                    onClick={() => setPage('customer')}
                  >
                    กลับหน้าเข้าสู่ระบบ
                  </p>
                </>
              )}

              {page === 'partner' && (
                <>
                  <h2 style={{ fontSize: 21 }}>เข้าสู่ระบบร้านค้า</h2>
                  <input
                    style={inputStyle}
                    placeholder="อีเมลร้านค้า"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <input
                    style={inputStyle}
                    placeholder="รหัสผ่าน"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button style={buttonStyle} onClick={loginPartner}>
                    เข้าสู่ระบบร้านค้า
                  </button>
                  <p
                    style={{ textAlign: 'center', fontSize: 13, color: '#888' }}
                  >
                    ยังไม่มีบัญชี?{' '}
                    <span
                      style={linkStyle}
                      onClick={() => setPage('partner-register')}
                    >
                      สมัครเป็นพาร์ตเนอร์
                    </span>
                  </p>
                  <p
                    style={{ ...linkStyle, textAlign: 'center' }}
                    onClick={() => setPage('customer')}
                  >
                    กลับหน้าหลัก
                  </p>
                </>
              )}

              {page === 'partner-register' && (
                <>
                  <h2 style={{ fontSize: 21 }}>สมัครเป็นพาร์ตเนอร์</h2>
                  <input
                    style={inputStyle}
                    placeholder="ชื่อเจ้าของร้าน"
                    value={partnerOwner}
                    onChange={(e) => setPartnerOwner(e.target.value)}
                  />
                  <input
                    style={inputStyle}
                    placeholder="ชื่อร้านอาหาร"
                    value={partnerShopName}
                    onChange={(e) => setPartnerShopName(e.target.value)}
                  />
                  <select
                    style={inputStyle}
                    value={partnerCategory}
                    onChange={(e) => setPartnerCategory(e.target.value)}
                  >
                    {categories
                      .filter((c) => c !== 'ทั้งหมด')
                      .map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                  </select>
                  <input
                    style={inputStyle}
                    placeholder="รายละเอียดร้าน"
                    value={partnerDescription}
                    onChange={(e) => setPartnerDescription(e.target.value)}
                  />
                  <input
                    style={inputStyle}
                    placeholder="อีเมลร้านค้า"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <input
                    style={inputStyle}
                    placeholder="รหัสผ่าน"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button style={buttonStyle} onClick={registerPartner}>
                    ส่งใบสมัครร้านค้า
                  </button>
                  <p
                    style={{ fontSize: 12, color: '#999', textAlign: 'center' }}
                  >
                    ร้านค้าต้องรอแอดมินอนุมัติก่อนเปิดให้บริการ
                  </p>
                  <p
                    style={{ ...linkStyle, textAlign: 'center' }}
                    onClick={() => setPage('customer')}
                  >
                    กลับหน้าหลัก
                  </p>
                </>
              )}

              {page === 'admin' && (
                <>
                  <h2 style={{ textAlign: 'center', fontSize: 21 }}>
                    🔐 Admin Login
                  </h2>
                  <p
                    style={{ textAlign: 'center', color: '#999', fontSize: 13 }}
                  >
                    สำหรับผู้ดูแลระบบเท่านั้น
                  </p>
                  <input
                    style={inputStyle}
                    placeholder="อีเมลผู้ดูแล"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <input
                    style={inputStyle}
                    placeholder="รหัสผ่าน"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button style={buttonStyle} onClick={loginAdmin}>
                    เข้าสู่ระบบแอดมิน
                  </button>
                  <p
                    style={{ ...linkStyle, textAlign: 'center' }}
                    onClick={() => setPage('customer')}
                  >
                    กลับหน้าหลัก
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CUSTOMER HOME */}
      {page === 'home' && (
        <main
          className="app-page home-page"
          style={{
            width: '100%',
            maxWidth: 760,
            margin: '0 auto',
            padding: '25px clamp(15px, 4vw, 28px) 42px',
            boxSizing: 'border-box',
          }}
        >
          <header
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 14,
              flexWrap: 'wrap',
              marginBottom: 26,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  color: '#b58b98',
                  fontSize: 10,
                  fontWeight: 800,
                  letterSpacing: 2.2,
                  marginBottom: 7,
                }}
              >
                LUNCHRUSH SCHOOL FOOD
              </div>
              <h1
                style={{
                  color: theme.color,
                  fontSize: 30,
                  lineHeight: 1.15,
                  letterSpacing: '-0.7px',
                  margin: 0,
                  fontWeight: 850,
                }}
              >
                LunchRush <span style={{ fontSize: 23 }}>🍱</span>
              </h1>
              <p
                style={{
                  color: '#8f777e',
                  fontSize: 18,
                  fontWeight: 750,
                  lineHeight: 1.5,
                  margin: '9px 0 0',
                }}
              >
                มื้อนี้กินอะไรดี? <span>🍝</span>
              </p>
              <p style={{ color: '#aa969b', fontSize: 12, margin: '3px 0 0' }}>
                สั่งอาหารง่าย ๆ ไม่ต้องต่อคิว
              </p>
            </div>
            <div
              style={{
                flexShrink: 0,
                width: 48,
                height: 48,
                borderRadius: '50%',
                overflow: 'hidden',
                background: 'white',
                display: 'grid',
                placeItems: 'center',
                fontSize: 23,
                boxShadow: '0 2px 10px #0000000d',
              }}
            >
              {profileImage ? (
                <img
                  src={profileImage}
                  alt="โปรไฟล์"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                '👤'
              )}
            </div>
          </header>

          <section
            role="button"
            tabIndex={0}
            aria-label="ดูประวัติการเติมเงินและการใช้จ่าย"
            onClick={() => setPage('wallet')}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') setPage('wallet');
            }}
            style={{
              ...cardStyle,
              marginBottom: 22,
              padding: '18px 20px',
              borderRadius: 22,
              border: '1px solid #f3dce5',
              background: 'linear-gradient(135deg, #ffffff 0%, #fff7fa 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 14,
              cursor: 'pointer',
              boxShadow: '0 10px 28px #8d53600d',
              transition: 'box-shadow 0.2s ease',
            }}
          >
            <div style={{ minWidth: 0, flex: '1 1 160px' }}>
              <p style={{ margin: '0 0 6px', color: '#888', fontSize: 13 }}>
                💳 ยอดเงินคงเหลือ
              </p>
              <div
                style={{
                  color: theme.color,
                  fontSize: 29,
                  fontWeight: 800,
                  lineHeight: 1.25,
                  letterSpacing: '-0.4px',
                  overflowWrap: 'anywhere',
                }}
              >
                ฿{walletBalance.toLocaleString('th-TH')}
              </div>
              <p style={{ margin: '6px 0 0', color: '#999', fontSize: 11 }}>
                แตะกรอบนี้เพื่อดูประวัติเติมเงินและการใช้จ่าย
              </p>
            </div>
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setPage('topup');
              }}
              style={{
                flex: '0 0 auto',
                border: 'none',
                borderRadius: 10,
                padding: '9px 14px',
                background: theme.color,
                color: '#ffffff',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 3px 9px #e94b9128',
              }}
            >
              เติมเงิน
            </button>
          </section>

          <input
            style={{
              ...inputStyle,
              padding: '14px 16px',
              borderRadius: 13,
              marginBottom: 4,
              fontSize: 14,
            }}
            placeholder="ค้นหาร้านอาหารหรือเมนู..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <h3
            style={{
              fontSize: 18,
              lineHeight: 1.4,
              margin: '27px 0 12px',
              color: '#59434b',
            }}
          >
            เลือกตามหมวดหมู่ <span style={{ fontSize: 15 }}>♡</span>
          </h3>
          <div
            style={{
              display: 'flex',
              gap: 8,
              overflowX: 'auto',
              paddingBottom: 10,
            }}
          >
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                style={{
                  border: 'none',
                  borderRadius: 20,
                  padding: '10px 15px',
                  whiteSpace: 'nowrap',
                  background: category === c ? theme.color : 'white',
                  color: category === c ? 'white' : '#666',
                  cursor: 'pointer',
                  fontSize: 13,
                }}
              >
                {c}
              </button>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'end',
              justifyContent: 'space-between',
              gap: 8,
              margin: '24px 0 13px',
            }}
          >
            <div>
              <h3
                style={{
                  fontSize: 18,
                  lineHeight: 1.4,
                  margin: 0,
                  color: '#59434b',
                }}
              >
                ร้านอาหาร
              </h3>
              <p style={{ color: '#aa969b', fontSize: 12, margin: '4px 0 0' }}>
                เลือกร้านโปรดแล้วสั่งได้เลย
              </p>
            </div>
            <span style={{ color: theme.color, fontSize: 11, fontWeight: 700 }}>
              ร้านค้าในโรงเรียน
            </span>
          </div>

          {filteredShops.length > 0 ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns:
                  'repeat(auto-fit, minmax(min(100%, 235px), 1fr))',
                gap: 16,
              }}
            >
              {filteredShops.map((shop) => (
                <div
                  key={shop.id}
                  style={{
                    ...cardStyle,
                    margin: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    minWidth: 0,
                  }}
                >
                  <div style={{ height: 125, borderRadius: 13, background: theme.light, overflow: 'hidden', display: 'grid', placeItems: 'center', fontSize: 55, flexShrink: 0 }}>
                    {shop.image ? <img src={shop.image} alt={`รูป ${shop.name}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : '🍽️'}
                  </div>
                  <h3
                    style={{
                      fontSize: 16,
                      lineHeight: 1.45,
                      margin: '15px 0 6px',
                    }}
                  >
                    {shop.name}
                  </h3>
                  <p
                    style={{
                      color: '#888',
                      fontSize: 13,
                      lineHeight: 1.65,
                      margin: '0 0 16px',
                      flex: 1,
                    }}
                  >
                    {shop.description}
                  </p>
                  <button
                    style={{
                      ...buttonStyle,
                      marginTop: 'auto',
                      padding: '13px 12px',
                    }}
                    onClick={() => {
                      setSelectedShop(shop);
                      setPage('shop');
                    }}
                  >
                    ดูเมนูอาหาร
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                ...cardStyle,
                textAlign: 'center',
                padding: '42px 22px',
                marginTop: 5,
                borderRadius: 22,
                border: '1px dashed #e8c5d3',
                background: 'linear-gradient(145deg, #fff 0%, #fff6fa 100%)',
                boxShadow: '0 10px 28px #8d53600b',
              }}
            >
              <div
                style={{
                  width: 82,
                  height: 82,
                  margin: '0 auto 14px',
                  borderRadius: 26,
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: 42,
                  background: '#fff0f6',
                }}
              >
                🍽️
              </div>
              <h3 style={{ fontSize: 18, color: '#59434b', margin: '0 0 8px' }}>
                รอร้านอาหารมาเปิดให้บริการ
              </h3>
              <p
                style={{
                  color: '#888',
                  fontSize: 13,
                  lineHeight: 1.85,
                  margin: '8px 0 0',
                }}
              >
                ขณะนี้ยังไม่มีร้านอาหารในระบบ
                <br />
                ร้านค้าที่สมัครและผ่านการอนุมัติจะแสดงที่นี่
              </p>
            </div>
          )}
        </main>
      )}

      {/* SHOP */}
      {page === 'shop' && selectedShop && (
        <main
          className="app-page shop-page"
          style={{
            width: '100%',
            maxWidth: 800,
            margin: '0 auto',
            padding: '18px 16px 30px',
            boxSizing: 'border-box',
          }}
        >
          <button
            style={{
              ...outlineButton,
              width: 'auto',
              minHeight: 44,
              padding: '11px 17px',
              borderRadius: 13,
              border: '1px solid #e7b8cb',
              background: '#fff',
              color: '#bd4778',
              fontWeight: 800,
              boxShadow: '0 4px 12px #9c47600d',
            }}
            onClick={() => setPage('home')}
          >
            ← กลับหน้าร้านอาหาร
          </button>

          <div
            style={{
              ...cardStyle,
              width: '100%',
              boxSizing: 'border-box',
              textAlign: 'center',
              marginTop: 16,
              padding: '24px 18px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              overflow: 'hidden',
            }}
          >
            <div className="customer-shop-brand">
              {selectedShop.image ? (
                <img src={selectedShop.image} alt={`รูป${selectedShop.name}`} />
              ) : (
                <span>🏪</span>
              )}
            </div>
            <h2
              style={{
                display: 'block',
                width: '100%',
                margin: 0,
                padding: 0,
                lineHeight: 1.4,
                fontSize: 23,
                overflowWrap: 'anywhere',
              }}
            >
              {selectedShop.name}
            </h2>
            <p
              style={{
                display: 'block',
                width: '100%',
                color: '#999',
                fontSize: 13,
                lineHeight: 1.65,
                margin: 0,
                overflowWrap: 'anywhere',
              }}
            >
              {selectedShop.description}
            </p>
          </div>

          <h3
            style={{ margin: '24px 0 12px', lineHeight: 1.5, display: 'block' }}
          >
            เมนูอาหาร
          </h3>
          {selectedShop.foods.length === 0 ? (
            <div
              style={{
                ...cardStyle,
                width: '100%',
                boxSizing: 'border-box',
                textAlign: 'center',
                color: '#999',
                padding: '24px 18px',
                lineHeight: 1.7,
                overflowWrap: 'anywhere',
              }}
            >
              ร้านนี้ยังไม่มีเมนูอาหาร
            </div>
          ) : (
            selectedShop.foods.map((food) => (
              <div key={food.id} style={{ marginBottom: 14, minWidth: 0 }}>
                <div
                  className="food-menu-card"
                  style={{
                    ...cardStyle,
                    marginBottom: 0,
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    minWidth: 0,
                  }}
                >
                  {food.image ? (
                    <img className="food-menu-image" src={food.image} alt={food.name} />
                  ) : (
                    <div className="food-menu-image food-image-placeholder" aria-label="ยังไม่มีรูปอาหาร">🍽️</div>
                  )}
                  <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                    <b style={{ lineHeight: 1.5, overflowWrap: 'anywhere' }}>
                      🍽️ {food.name}
                    </b>
                    <p
                      style={{
                        color: theme.color,
                        fontWeight: 600,
                        margin: '7px 0',
                      }}
                    >
                      {food.price} บาท
                    </p>
                    {food.description && (
                      <p
                        style={{
                          color: '#999',
                          fontSize: 12,
                          lineHeight: 1.6,
                          margin: 0,
                        }}
                      >
                        {food.description}
                      </p>
                    )}
                    {(food.optionGroups || []).length > 0 && (
                      <p
                        style={{
                          color: '#888',
                          fontSize: 12,
                          margin: '8px 0 0',
                        }}
                      >
                        มีตัวเลือกเพิ่มเติม {(food.optionGroups || []).length}{' '}
                        หัวข้อ
                      </p>
                    )}
                  </div>
                  <button
                    style={{
                      ...buttonStyle,
                      width: 'auto',
                      flex: '0 0 auto',
                      padding: '11px 16px',
                    }}
                    onClick={() => startCustomizeFood(food, selectedShop)}
                  >
                    + เลือก / เพิ่ม
                  </button>
                </div>
                {customizingFood?.id === food.id && (
                  <div
                    style={{
                      position: 'fixed',
                      inset: 0,
                      zIndex: 20000,
                      background: 'rgba(20,16,19,.48)',
                      display: 'flex',
                      alignItems: 'flex-end',
                      justifyContent: 'center',
                    }}
                  >
                    <div
                      className="food-customizer-panel"
                      style={{
                        width: '100%',
                        maxWidth: 620,
                        height: '100dvh',
                        maxHeight: '100dvh',
                        background: '#fff',
                        minHeight: 0,
                        borderRadius: 0,
                        display: 'flex',
                        flexDirection: 'column',
                        overflow: 'hidden',
                        boxShadow: '0 -12px 40px rgba(0,0,0,.16)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '18px 20px 14px',
                          borderBottom: '1px solid #f0edf0',
                          flex: '0 0 auto',
                        }}
                      >
                        <button
                          aria-label="ปิด"
                          onClick={() => {
                            setCustomizingFood(null);
                            setOptionSelections({});
                          }}
                          style={{
                            border: 0,
                            background: 'transparent',
                            fontSize: 28,
                            color: '#333',
                            cursor: 'pointer',
                            width: 38,
                          }}
                        >
                          ×
                        </button>
                        <b
                          style={{
                            fontSize: 17,
                            color: '#252126',
                            textAlign: 'center',
                            flex: 1,
                          }}
                        >
                          เลือกตัวเลือกของเมนู
                        </b>
                        <span style={{ width: 38 }} />
                      </div>
                      <div
                        className="food-customizer-scroll"
                        style={{
                          overflowY: 'auto',
                          WebkitOverflowScrolling: 'touch',
                          overscrollBehavior: 'contain',
                          overscrollBehavior: 'contain',
                          minHeight: 0,
                          flex: '1 1 auto',
                          paddingBottom: 22,
                        }}
                      >
                        <div style={{ padding: '22px 22px 16px' }}>
                          {customizingFood.image ? (
                            <img className="food-customize-image" src={customizingFood.image} alt={customizingFood.name} />
                          ) : null}
                          <div
                            style={{
                              fontSize: 23,
                              fontWeight: 850,
                              lineHeight: 1.25,
                              color: '#201d20',
                            }}
                          >
                            {customizingFood.name}
                          </div>
                          <div
                            style={{
                              marginTop: 8,
                              color: theme.color,
                              fontWeight: 800,
                              fontSize: 17,
                            }}
                          >
                            {customizingFood.price} บาท
                          </div>
                          {customizingFood.description && (
                            <p
                              style={{
                                margin: '7px 0 0',
                                color: '#888',
                                fontSize: 13,
                              }}
                            >
                              {customizingFood.description}
                            </p>
                          )}
                        </div>
                        {(customizingFood.optionGroups || []).map(
                          (group, groupIndex) => (
                            <section
                              key={group.id}
                              style={{
                                padding: '20px 22px 16px',
                                borderTop: '1px solid #e9e7e9',
                              }}
                            >
                              <div
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: 10,
                                  marginBottom: 16,
                                }}
                              >
                                <h3
                                  style={{
                                    margin: 0,
                                    fontSize: 20,
                                    lineHeight: 1.3,
                                    color: '#211f22',
                                    fontWeight: 850,
                                  }}
                                >
                                  {group.title}
                                </h3>
                                <span
                                  style={{
                                    flex: '0 0 auto',
                                    borderRadius: 999,
                                    padding: '6px 13px',
                                    background: '#dcfce7',
                                    color: '#087443',
                                    fontSize: 13,
                                    fontWeight: 800,
                                  }}
                                >
                                  {`คำถาม ${groupIndex + 1}/${(customizingFood.optionGroups || []).length}`}
                                </span>
                              </div>
                              {group.required === false && (
                                <label
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 14,
                                    minHeight: 58,
                                    padding: '8px 2px',
                                    cursor: 'pointer',
                                    color: '#454047',
                                    fontSize: 17,
                                  }}
                                >
                                  <input
                                    type="radio"
                                    name={`option-${food.id}-${group.id}`}
                                    checked={!optionSelections[group.id]}
                                    onChange={() =>
                                      setOptionSelections((previous) => ({
                                        ...previous,
                                        [group.id]: '',
                                      }))
                                    }
                                    style={{
                                      width: 22,
                                      height: 22,
                                      accentColor: theme.color,   
                                      flex: '0 0 auto',
                                    }}
                                  />
                                  <span>ไม่รับ / None</span>
                                </label>
                              )}
                              {group.choices.map((choice, choiceIndex) => (
                                <label
                                  key={`${group.id}-${choiceIndex}`}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 14,
                                    minHeight: 64,
                                    padding: '8px 2px',
                                    borderBottom:
                                      choiceIndex === group.choices.length - 1
                                        ? 0
                                        : '1px solid #f3f1f2',
                                    cursor: 'pointer',
                                    color:
                                      optionSelections[group.id] === choice
                                        ? '#242126'
                                        : '#4e4a4e',
                                    fontSize: 17,
                                    fontWeight:   
                                      optionSelections[group.id] === choice
                                        ? 700
                                        : 450,
                                  }}
                                >
                                  <input
                                    type="radio"
                                    name={`option-${food.id}-${group.id}`}
                                    checked={
                                      optionSelections[group.id] === choice
                                    }
                                    onChange={() =>
                                      setOptionSelections((previous) => ({
                                        ...previous,
                                        [group.id]: choice,
                                      }))
                                    }
                                    style={{
                                      width: 22,
                                      height: 22,
                                      accentColor: theme.color,
                                      flex: '0 0 auto',
                                    }}
                                  />
                                  <span style={{ flex: 1, lineHeight: 1.35 }}>
                                    {choice}
                                  </span>
                                </label>
                              ))}
                              {group.required !== false &&
                                !optionSelections[group.id] && (
                                  <div
                                    style={{
                                      fontSize: 12,
                                      color: '#999',
                                      marginTop: 5,
                                    }}
                                  >
                                    กรุณาเลือก 1 รายการ
                                  </div>
                                )}
                            </section>
                          )
                        )}
                        <section
                          style={{
                            padding: '22px',
                            borderTop: '1px solid #e9e7e9',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              marginBottom: 12,
                            }}
                          >
                            <h3
                              style={{
                                margin: 0,
                                fontSize: 20,
                                color: '#211f22',
                                fontWeight: 850,
                              }}
                            >
                              หมายเหตุถึงร้านอาหาร
                            </h3>
                            <span
                              style={{
                                borderRadius: 999,
                                padding: '6px 12px',
                                background: '#f3f3f3',
                                color: '#666',
                                fontSize: 12,
                                fontWeight: 700,
                              }}
                            >
                              ไม่จำเป็นต้องระบุ
                            </span>
                          </div>
                          <textarea
                            value={customFoodNote}
                            onChange={(event) =>
                              setCustomFoodNote(event.target.value)
                            }
                            rows={3}
                            placeholder="ระบุรายละเอียดคำขอ (ขึ้นอยู่กับดุลยพินิจของร้าน)"
                            style={{
                              width: '100%',
                              boxSizing: 'border-box',
                              border: '1.5px solid #dedede',
                              borderRadius: 18,
                              padding: 16,
                              resize: 'vertical',
                              minHeight: 110,
                              fontSize: 16,
                              lineHeight: 1.5,
                              outlineColor: theme.color,
                            }}
                          />
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 32,
                              marginTop: 22,
                            }}
                          >
                            <button
                              type="button"
                              aria-label="ลดจำนวน"
                              onClick={() =>
                                setCustomFoodQuantity((value) =>
                                  Math.max(1, value - 1)
                                )
                              }
                              style={{
                                width: 48,
                                height: 48,
                                border: 0,
                                borderRadius: '50%',
                                background: '#dcfce7',
                                color: '#078044',
                                fontSize: 28,
                                cursor: 'pointer',
                              }}
                            >
                              −
                            </button>
                            <strong
                              style={{
                                minWidth: 24,
                                textAlign: 'center',
                                fontSize: 22,
                              }}
                            >
                              {customFoodQuantity}
                            </strong>
                            <button
                              type="button"
                              aria-label="เพิ่มจำนวน"
                              onClick={() =>
                                setCustomFoodQuantity((value) =>
                                  Math.min(99, value + 1)
                                )
                              }
                              style={{
                                width: 48,
                                height: 48,
                                border: 0,
                                borderRadius: '50%',
                                background: '#00b65a',
                                color: '#fff',
                                fontSize: 28,
                                cursor: 'pointer',
                              }}
                            >
                              +
                            </button>
                          </div>
                        </section>
                      </div>
                      <div
                        className="food-customizer-footer"
                        style={{
                          flex: '0 0 auto',
                          padding:
                            '14px 18px calc(16px + env(safe-area-inset-bottom))',
                          borderTop: '1px solid #eee',
                          position: 'relative',
                          zIndex: 5,
                          background: 'rgba(255,255,255,.98)',
                          boxShadow: '0 -5px 20px rgba(0,0,0,.05)',
                        }}
                      >
                        <button
                          className="food-customizer-add-button"
                          type="button"
                          onClick={() => confirmCustomizedFood(selectedShop)}
                          style={{
                            width: '100%',
                            border: 0,
                            borderRadius: 999,
                            padding: '17px 20px',
                            background: theme.color,
                            color: '#fff',
                            fontSize: 17,
                            fontWeight: 850,
                            cursor: 'pointer',
                          }}
                        >
                          เพิ่มลงตะกร้า ·{' '}
                          {(
                            customizingFood.price * customFoodQuantity
                          ).toLocaleString('th-TH')}{' '}
                          บาท
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </main>
      )}

      {/* CART */}
      {page === 'cart' && (
        <main
          className="app-page cart-page"
          style={{
            width: '100%',
            maxWidth: 700,
            margin: '0 auto',
            padding: '22px 18px calc(130px + env(safe-area-inset-bottom))',
            boxSizing: 'border-box',
            position: 'relative',
          }}
        >
          <button
            type="button"
            style={{
              ...outlineButton,
              width: 'auto',
              minHeight: 44,
              padding: '10px 16px',
              marginBottom: 18,
              borderRadius: 13,
              border: '1px solid #e7b8cb',
              color: '#bd4778',
              background: '#fff',
              fontWeight: 800,
            }}
            onClick={() => setPage('home')}
          >
            ← กลับหน้าหลัก
          </button>
          <header
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              marginBottom: 26,
              padding: '4px 2px',
            }}
          >
            <div
              style={{
                width: 58,
                height: 58,
                flex: '0 0 58px',
                display: 'grid',
                placeItems: 'center',
                borderRadius: 18,
                background: 'white',
                boxShadow: '0 4px 15px #0000000a',
                fontSize: 29,
              }}
            >
              🛒
            </div>
            <div style={{ minWidth: 0 }}>
              <h2 style={{ margin: '0 0 6px', fontSize: 23, lineHeight: 1.35 }}>
                ตะกร้าสินค้า
              </h2>
              <p
                style={{
                  margin: 0,
                  color: '#999',
                  fontSize: 13,
                  lineHeight: 1.6,
                }}
              >
                ตรวจสอบรายการอาหารของคุณ
              </p>
            </div>
          </header>

          {cart.length === 0 ? (
            <div
              style={{
                ...cardStyle,
                width: '100%',
                minHeight: 230,
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 18,
                textAlign: 'center',
                padding: '38px 24px',
                overflow: 'hidden',
                border: '1px dashed #e8cbd8',
                boxShadow: '0 5px 20px #00000006',
              }}
            >
              <div
                style={{
                  width: 82,
                  height: 82,
                  display: 'grid',
                  placeItems: 'center',
                  borderRadius: 26,
                  background: theme.light,
                  fontSize: 42,
                  lineHeight: 1,
                }}
              >
                🛒
              </div>
              <div style={{ width: '100%' }}>
                <h3
                  style={{
                    margin: '0 0 8px',
                    color: '#555',
                    fontSize: 17,
                    lineHeight: 1.5,
                  }}
                >
                  ยังไม่มีสินค้าในตะกร้า
                </h3>
                <p
                  style={{
                    color: '#999',
                    fontSize: 13,
                    lineHeight: 1.8,
                    margin: 0,
                    width: '100%',
                    whiteSpace: 'normal',
                    overflowWrap: 'anywhere',
                    textAlign: 'center',
                  }}
                >
                  เลือกร้านอาหารและเพิ่มเมนูที่ต้องการได้เลย
                </p>
              </div>
              <button
                type="button"
                style={{
                  ...buttonStyle,
                  width: 'auto',
                  minWidth: 170,
                  padding: '12px 20px',
                }}
                onClick={() => setPage('home')}
              >
                เลือกอาหาร
              </button>
            </div>
          ) : (
            <>
              {cart.map((item) => (
                <div
                  key={item.cartId}
                  style={{
                    ...cardStyle,
                    padding: 20,
                    marginBottom: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'stretch',
                    gap: 14,
                    border: '1px solid #f1e5eb',
                    boxShadow: '0 5px 18px #00000007',
                  }}
                >
                  {item.image ? (
                    <img className="food-cart-image" src={item.image} alt={item.name} />
                  ) : (
                    <div className="food-cart-image food-image-placeholder">🍽️</div>
                  )}
                  <div style={{ minWidth: 0, width: '100%' }}>
                    <b style={{ lineHeight: 1.5 }}>{item.name}</b>
                    <p style={{ color: '#888', fontSize: 12, margin: '5px 0' }}>
                      {item.shopName}
                    </p>
                    {item.selectedOptions?.length > 0 && (
                      <div
                        style={{
                          margin: '7px 0',
                          color: '#777',
                          fontSize: 12,
                          lineHeight: 1.7,
                        }}
                      >
                        {item.selectedOptions.map((option, index) => (
                          <div key={`${item.cartId}-${index}`}>
                            {option.groupTitle}: {option.choice}
                          </div>
                        ))}
                      </div>
                    )}
                    {item.note && (
                      <p
                        style={{
                          margin: '7px 0',
                          color: '#777',
                          fontSize: 12,
                          lineHeight: 1.6,
                        }}
                      >
                        หมายเหตุ: {item.note}
                      </p>
                    )}
                    <p
                      style={{
                        margin: '6px 0 0',
                        fontWeight: 600,
                        color: theme.color,
                      }}
                    >
                      {item.price} × {item.quantity || 1} ={' '}
                      {item.price * (item.quantity || 1)} บาท
                    </p>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      paddingTop: 12,
                      borderTop: '1px solid #f5eaf0',
                    }}
                  >
                    <button
                      style={{
                        border: '1px solid #f4cbd7',
                        borderRadius: 10,
                        padding: '10px 16px',
                        background: '#fff5f7',
                        color: '#c64b62',
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                      onClick={() =>
                        setCart((previous) =>
                          previous.filter((food) => food.cartId !== item.cartId)
                        )
                      }
                    >
                      ลบรายการ
                    </button>
                  </div>
                </div>
              ))}
              <div
                style={{
                  ...cardStyle,
                  padding: 20,
                  marginTop: 18,
                  marginBottom: 8,
                  border: `1px solid ${theme.color}22`,
                }}
              >
                <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>
                  เวลาที่ต้องการรับอาหาร
                </h3>
                <p
                  style={{
                    margin: '0 0 10px',
                    color: '#888',
                    fontSize: 12,
                    lineHeight: 1.6,
                  }}
                >
                  เลือกเวลาล่วงหน้าได้ ร้านค้าจะเห็นเวลาที่คุณนัดรับ
                </p>
                <input
                  type="datetime-local"
                  style={inputStyle}
                  min={new Date(
                    Date.now() +
                      5 * 60000 -
                      new Date().getTimezoneOffset() * 60000
                  )
                    .toISOString()
                    .slice(0, 16)}
                  value={pickupAt}
                  onChange={(e) => setPickupAt(e.target.value)}
                />
                <h3
                  style={{
                    margin: '8px 0 16px',
                    fontSize: 19,
                    lineHeight: 1.5,
                  }}
                >
                  รวมทั้งหมด:{' '}
                  <span style={{ color: theme.color }}>{total} บาท</span>
                </h3>
                <button
                  type="button"
                  className="checkout-confirm-button"
                  style={{ ...buttonStyle, padding: 16, fontSize: 16, fontWeight: 900 }}
                  onClick={checkoutOrder}
                  aria-label="ยืนยันสั่งซื้อและจ่ายจากกระเป๋าเงิน"
                >
                  ✓ ยืนยันสั่งซื้อและจ่ายจากกระเป๋าเงิน
                </button>
                <p
                  style={{
                    margin: '10px 0 0',
                    color: '#999',
                    fontSize: 12,
                    lineHeight: 1.6,
                  }}
                >
                  ระบบจะหักยอดจากกระเป๋าเงินทดลองเมื่อกดยืนยัน
                  หากยอดไม่พอจะพาไปหน้าเติมเงิน
                </p>
              </div>
            </>
          )}
        </main>
      )}

      {/* CUSTOMER ORDER HISTORY */}
      {page === 'orders' && (
        <main
          className="app-page"
          style={{
            width: '100%',
            maxWidth: 760,
            margin: '0 auto',
            padding: '22px 16px 34px',
            boxSizing: 'border-box',
          }}
        >
          <button
            type="button"
            style={{
              ...outlineButton,
              width: 'auto',
              minHeight: 44,
              padding: '10px 16px',
              borderRadius: 13,
              marginBottom: 16,
              fontWeight: 800,
            }}
            onClick={() => setPage('home')}
          >
            ← กลับหน้าหลัก
          </button>
          {pageTitle(
            '🧾 ประวัติการสั่งซื้อ',
            'ติดตามสถานะและดูรายการอาหารที่เคยสั่ง'
          )}
          {orders.filter((order) => order.customerEmail === customerEmail)
            .length === 0 ? (
            <div
              style={{
                ...cardStyle,
                textAlign: 'center',
                padding: '34px 18px',
              }}
            >
              <div style={{ fontSize: 42, marginBottom: 10 }}>🛍️</div>
              <b style={{ color: '#684d58' }}>ยังไม่มีประวัติการสั่งซื้อ</b>
              <p style={{ color: '#999', fontSize: 13, lineHeight: 1.7 }}>
                เมื่อสั่งอาหารแล้ว รายการและสถานะจะแสดงที่หน้านี้
              </p>
              <button
                style={{ ...buttonStyle, maxWidth: 220, margin: '8px auto 0' }}
                onClick={() => setPage('home')}
              >
                เลือกร้านอาหาร
              </button>
            </div>
          ) : (
            orders
              .filter((order) => order.customerEmail === customerEmail)
              .map((order) => (
                <div
                  key={order.id}
                  style={{
                    ...cardStyle,
                    border: '1px solid #f1dce6',
                    padding: 16,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <b style={{ color: '#624653' }}>{order.shopName}</b>
                    <span
                      style={{
                        borderRadius: 20,
                        padding: '6px 10px',
                        background:
                          order.status === 'ยกเลิก' ? '#fff0f0' : theme.light,
                        color: order.status === 'ยกเลิก' ? '#c44' : theme.color,
                        fontSize: 12,
                        fontWeight: 800,
                      }}
                    >
                      {order.status}
                    </span>
                  </div>
                  <p style={{ color: '#999', fontSize: 11, margin: '8px 0' }}>
                    ออเดอร์ #{String(order.id).slice(-7)} ·{' '}
                    {new Date(order.createdAt).toLocaleString('th-TH')}
                  </p>
                  <p
                    style={{
                      color: theme.color,
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    นัดรับอาหาร:{' '}
                    {order.pickupAt
                      ? new Date(order.pickupAt).toLocaleString('th-TH', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })
                      : 'ไม่ได้ระบุ'}
                  </p>
                  {order.items.map((item, index) => (
                    <div
                      key={`${order.id}-${item.cartId}-${index}`}
                      style={{
                        borderTop: '1px solid #f3e8ed',
                        padding: '9px 0',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <b>{item.name}</b>
                        <b>{item.price} บาท</b>
                      </div>
                      {item.selectedOptions?.map((option, i) => (
                        <p
                          key={i}
                          style={{
                            margin: '3px 0',
                            color: '#999',
                            fontSize: 12,
                          }}
                        >
                          {option.groupTitle}: {option.choice}
                        </p>
                      ))}
                      {item.note && (
                        <p
                          style={{
                            margin: '3px 0',
                            color: '#777',
                            fontSize: 12,
                          }}
                        >
                          หมายเหตุ: {item.note}
                        </p>
                      )}
                    </div>
                  ))}
                  <div
                    style={{
                      borderTop: '1px solid #f3e8ed',
                      paddingTop: 10,
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontWeight: 800,
                      color: theme.color,
                    }}
                  >
                    <span>ยอดรวม</span>
                    <span>{order.total} บาท</span>
                  </div>
                </div>
              ))
          )}
        </main>
      )}

      {/* WALLET HISTORY */}
      {page === 'wallet' && (
        <main
          className="app-page"
          style={{
            width: '100%',
            maxWidth: 760,
            margin: '0 auto',
            padding: '22px 16px 30px',
            boxSizing: 'border-box',
          }}
        >
          <button
            style={{
              ...outlineButton,
              width: 'auto',
              minHeight: 44,
              padding: '10px 16px',
              marginBottom: 16,
              borderRadius: 13,
              border: '1px solid #e7b8cb',
              color: '#bd4778',
              background: '#fff',
              fontWeight: 800,
            }}
            onClick={() => setPage('home')}
          >
            ← กลับหน้าหลัก
          </button>
          {pageTitle(
            '📋 ประวัติรายการเงิน',
            'ประวัติการเติมเงินและการใช้จ่ายของคุณ'
          )}

          <div
            style={{
              ...cardStyle,
              padding: 18,
              marginBottom: 16,
              border: '1px solid #f0dce5',
              background: '#fff',
            }}
          >
            <p style={{ margin: '0 0 5px', color: '#888', fontSize: 13 }}>
              ยอดเงินคงเหลือปัจจุบัน
            </p>
            <div style={{ color: theme.color, fontSize: 28, fontWeight: 800 }}>
              ฿{walletBalance.toLocaleString('th-TH')}
            </div>
          </div>

          <div style={{ ...cardStyle, padding: 16, overflow: 'hidden' }}>
            <h3 style={{ margin: '0 0 14px', fontSize: 17 }}>รายการย้อนหลัง</h3>
            {walletTransactions.length === 0 ? (
              <div
                style={{
                  textAlign: 'center',
                  padding: '30px 12px',
                  color: '#999',
                  lineHeight: 1.8,
                }}
              >
                <div style={{ fontSize: 34, marginBottom: 8 }}>🧾</div>
                <b style={{ color: '#777' }}>ยังไม่มีประวัติรายการ</b>
                <p style={{ margin: '5px 0 0', fontSize: 12 }}>
                  เมื่อเติมเงินหรือสั่งอาหาร รายการจะแสดงที่นี่
                </p>
              </div>
            ) : (
              <div style={{ width: '100%', overflowX: 'auto' }}>
                <table
                  style={{
                    width: '100%',
                    minWidth: 520,
                    borderCollapse: 'collapse',
                    fontSize: 13,
                    textAlign: 'left',
                  }}
                >
                  <thead>
                    <tr style={{ background: '#fff5f9', color: '#8a6474' }}>
                      <th style={{ padding: '11px 9px', fontWeight: 700 }}>
                        วันที่ / เวลา
                      </th>
                      <th style={{ padding: '11px 9px', fontWeight: 700 }}>
                        รายการ
                      </th>
                      <th style={{ padding: '11px 9px', fontWeight: 700 }}>
                        รายละเอียด
                      </th>
                      <th
                        style={{
                          padding: '11px 9px',
                          fontWeight: 700,
                          textAlign: 'right',
                        }}
                      >
                        จำนวนเงิน
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {walletTransactions.map((transaction) => (
                      <tr
                        key={transaction.id}
                        style={{ borderBottom: '1px solid #f1e8ed' }}
                      >
                        <td
                          style={{
                            padding: '12px 9px',
                            color: '#777',
                            whiteSpace: 'nowrap',
                            fontSize: 11,
                          }}
                        >
                          {new Date(transaction.createdAt).toLocaleString(
                            'th-TH',
                            { dateStyle: 'short', timeStyle: 'short' }
                          )}
                        </td>
                        <td
                          style={{
                            padding: '12px 9px',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {transaction.type}
                        </td>
                        <td
                          style={{
                            padding: '12px 9px',
                            color: '#888',
                            minWidth: 130,
                          }}
                        >
                          {transaction.note}
                        </td>
                        <td
                          style={{
                            padding: '12px 9px',
                            textAlign: 'right',
                            whiteSpace: 'nowrap',
                            fontWeight: 800,
                            color:
                              transaction.type === 'จ่ายเงิน'
                                ? '#d45b5b'
                                : '#23966a',
                          }}
                        >
                          {transaction.type === 'จ่ายเงิน' ? '−' : '+'}฿
                          {transaction.amount.toLocaleString('th-TH')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          <button
            style={{ ...buttonStyle, marginTop: 14 }}
            onClick={() => setPage('topup')}
          >
            + เติมเงิน
          </button>
        </main>
      )}

      {/* TOP UP */}
      {page === 'topup' && (
        <main
          className="app-page"
          style={{
            width: '100%',
            maxWidth: 560,
            margin: '0 auto',
            padding: '22px 16px 34px',
            boxSizing: 'border-box',
          }}
        >
          <button
            style={{
              ...outlineButton,
              width: 'auto',
              minHeight: 44,
              padding: '10px 16px',
              marginBottom: 18,
              borderRadius: 13,
              border: '1px solid #e7b8cb',
              color: '#bd4778',
              background: '#fff',
              fontWeight: 800,
            }}
            onClick={() => setPage('home')}
          >
            ← กลับหน้าหลัก
          </button>
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <div
              style={{
                width: 66,
                height: 66,
                borderRadius: 22,
                margin: '0 auto 12px',
                display: 'grid',
                placeItems: 'center',
                fontSize: 31,
                background: theme.light,
              }}
            >
              💳
            </div>
            {pageTitle(
              'เติมเงินเข้ากระเป๋า',
              'เลือกจำนวนหรือพิมพ์ยอดที่ต้องการได้เลย'
            )}
          </div>
          <div
            style={{
              ...cardStyle,
              padding: 22,
              borderRadius: 22,
              border: '1px solid #f3dce7',
              boxShadow: '0 12px 35px #7a36500d',
            }}
          >
            <div
              style={{
                padding: 16,
                borderRadius: 16,
                background: `linear-gradient(135deg, ${theme.light}, #fff)`,
                marginBottom: 22,
              }}
            >
              <p style={{ margin: '0 0 5px', color: '#888', fontSize: 13 }}>
                ยอดเงินปัจจุบัน
              </p>
              <h2
                style={{
                  color: theme.color,
                  margin: 0,
                  fontSize: 30,
                  fontWeight: 850,
                }}
              >
                ฿{walletBalance.toLocaleString('th-TH')}
              </h2>
            </div>
            <label
              style={{
                display: 'block',
                fontSize: 14,
                fontWeight: 750,
                marginBottom: 9,
              }}
            >
              เลือกจำนวนเงินเริ่มต้น
            </label>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: 9,
                marginBottom: 20,
              }}
            >
              {[25, 50, 100].map((amount) => (
                <button
                  key={amount}
                  type="button"
                  onClick={() => setTopUpAmount(String(amount))}
                  style={{
                    ...outlineButton,
                    margin: 0,
                    padding: '13px 8px',
                    borderRadius: 13,
                    border: `1.5px solid ${
                      Number(topUpAmount) === amount ? theme.color : '#eadde3'
                    }`,
                    color:
                      Number(topUpAmount) === amount ? theme.color : '#666',
                    background:
                      Number(topUpAmount) === amount ? theme.light : '#fff',
                    fontWeight: 800,
                  }}
                >
                  ฿{amount}
                </button>
              ))}
            </div>
            <label
              style={{
                display: 'block',
                fontSize: 14,
                fontWeight: 750,
                marginBottom: 8,
              }}
            >
              หรือกรอกจำนวนเงินเอง (บาท)
            </label>
            <div style={{ position: 'relative', marginBottom: 8 }}>
              <span
                style={{
                  position: 'absolute',
                  left: 15,
                  top: 13,
                  color: theme.color,
                  fontWeight: 800,
                  fontSize: 18,
                }}
              >
                ฿
              </span>
              <input
                style={{
                  ...inputStyle,
                  padding: '14px 15px 14px 38px',
                  borderRadius: 13,
                  border: `1.5px solid ${theme.color}`,
                  fontSize: 20,
                  fontWeight: 800,
                  marginBottom: 0,
                }}
                type="number"
                min="1"
                max="10000"
                step="1"
                value={topUpAmount}
                onChange={(event) => setTopUpAmount(event.target.value)}
                placeholder="เช่น 1, 25, 37"
              />
            </div>
            <p
              style={{
                color: '#999',
                fontSize: 12,
                margin: '7px 0 18px',
                lineHeight: 1.6,
              }}
            >
              เติมได้ตามต้องการ ตั้งแต่ 1 บาทขึ้นไป
              ไม่จำเป็นต้องเลือกตามปุ่มด้านบน
            </p>
            <div
              style={{
                background: '#fff7fb',
                border: '1px solid #f6e0eb',
                borderRadius: 14,
                padding: 14,
                marginBottom: 16,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <span style={{ color: '#777', fontSize: 13 }}>
                ยอดที่จะเพิ่มเข้ากระเป๋า
              </span>
              <strong style={{ color: theme.color, fontSize: 22 }}>
                ฿
                {(Number(topUpAmount) > 0 && Number(topUpAmount) <= 10000
                  ? Number(topUpAmount)
                  : 0
                ).toLocaleString('th-TH')}
              </strong>
            </div>
            <button
              style={{
                ...buttonStyle,
                width: '100%',
                borderRadius: 13,
                padding: 15,
                fontSize: 15,
                fontWeight: 800,
              }}
              onClick={topUpWallet}
            >
              ยืนยันเติมเงิน
            </button>
            <button
              type="button"
              style={{
                ...outlineButton,
                width: '100%',
                marginTop: 10,
                borderRadius: 13,
              }}
              onClick={() => setPage('wallet')}
            >
              ดูประวัติการเติมเงินและการใช้จ่าย
            </button>
            <p
              style={{
                color: '#9a6a20',
                background: '#fff8e8',
                borderRadius: 12,
                padding: 12,
                fontSize: 11,
                lineHeight: 1.7,
                margin: '16px 0 0',
              }}
            >
              หมายเหตุ: เป็นระบบเติมเงินจำลองเพื่อทดลองใช้งานเท่านั้น
              ไม่เชื่อมต่อธนาคาร ไม่มีการโอนหรือหักเงินจริง
              ยอดเงินและประวัติเก็บไว้ในเบราว์เซอร์นี้
            </p>
          </div>
        </main>
      )}

      {/* PROFILE */}
      {page === 'profile' && (
        <main style={{ maxWidth: 650, margin: '0 auto', padding: 18 }}>
          <button
            type="button"
            style={{
              ...outlineButton,
              width: 'auto',
              minHeight: 44,
              padding: '10px 16px',
              marginBottom: 16,
              borderRadius: 13,
              border: '1px solid #e7b8cb',
              color: '#bd4778',
              background: '#fff',
              fontWeight: 800,
            }}
            onClick={() => setPage('home')}
          >
            ← กลับหน้าหลัก
          </button>
          {pageTitle('👤 โปรไฟล์ของฉัน', 'จัดการข้อมูลบัญชีของคุณ')}

          <div style={{ ...cardStyle, textAlign: 'center', padding: 25 }}>
            <div
              style={{
                width: 100,
                height: 100,
                borderRadius: '50%',
                overflow: 'hidden',
                background: theme.light,
                margin: '0 auto 14px',
                display: 'grid',
                placeItems: 'center',
                fontSize: 42,
              }}
            >
              {profileImage ? (
                <img
                  src={profileImage}
                  alt="รูปโปรไฟล์"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                '👤'
              )}
            </div>

            <h3 style={{ margin: '8px 0' }}>
              {profileName || 'ผู้ใช้งาน LunchRush'}
            </h3>
            <p style={{ color: '#999', fontSize: 13 }}>
              {email || 'บัญชีลูกค้า'}
            </p>
          </div>

          <div style={cardStyle}>
            <button
              style={outlineButton}
              onClick={() => {
                setEditingProfile((value) => !value);
                setShowThemes(false);
                setNewProfileName(profileName);
              }}
            >
              {editingProfile ? 'ปิดการแก้ไขโปรไฟล์' : '✏️ แก้ไขโปรไฟล์'}
            </button>

            {editingProfile && (
              <div
                style={{
                  marginTop: 18,
                  paddingTop: 16,
                  borderTop: '1px solid #f1e5eb',
                }}
              >
                <h3 style={{ fontSize: 16 }}>แก้ไขข้อมูลของฉัน</h3>
                <label
                  style={{ display: 'block', fontSize: 13, marginBottom: 8 }}
                >
                  เปลี่ยนรูปโปรไฟล์
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={changeProfileImage}
                  style={{ ...inputStyle, padding: 9 }}
                />
                <label
                  style={{ display: 'block', fontSize: 13, marginBottom: 8 }}
                >
                  เปลี่ยนชื่อ
                </label>
                <input
                  style={inputStyle}
                  placeholder="กรอกชื่อที่ต้องการ"
                  value={newProfileName}
                  onChange={(e) => setNewProfileName(e.target.value)}
                />
                <button style={buttonStyle} onClick={saveProfile}>
                  บันทึกการเปลี่ยนแปลง
                </button>
              </div>
            )}
          </div>

          <div style={cardStyle}>
            <button
              style={outlineButton}
              onClick={() => {
                setShowThemes((value) => !value);
                setEditingProfile(false);
              }}
            >
              {showThemes ? 'ปิดการเลือกธีม' : '🎨 เปลี่ยนธีม'}
            </button>

            {showThemes && (
              <div
                style={{
                  marginTop: 18,
                  paddingTop: 16,
                  borderTop: '1px solid #f1e5eb',
                }}
              >
                <h3 style={{ fontSize: 16 }}>เลือกสีธีมที่ต้องการ</h3>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(90px, 1fr))',
                    gap: 12,
                  }}
                >
                  {themes.map((item, index) => (
                    <button
                      key={item.name}
                      onClick={() => setThemeIndex(index)}
                      style={{
                        border:
                          themeIndex === index
                            ? `2px solid ${item.color}`
                            : '1px solid #eee',
                        borderRadius: 12,
                        padding: 12,
                        background: item.light,
                        cursor: 'pointer',
                        color: '#444',
                      }}
                    >
                      <div
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: '50%',
                          background: item.color,
                          margin: '0 auto 7px',
                        }}
                      />
                      <span style={{ fontSize: 13 }}>{item.name}</span>
                      {themeIndex === index && (
                        <div
                          style={{
                            fontSize: 11,
                            color: item.color,
                            marginTop: 4,
                          }}
                        >
                          ✓ กำลังใช้งาน
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            style={{ ...buttonStyle, background: '#888' }}
            onClick={logout}
          >
            ออกจากระบบ
          </button>
        </main>
      )}
      {/* PARTNER DASHBOARD */}
      {page === 'partner-home' && currentShop && (
        <main style={{ maxWidth: 850, margin: '0 auto', padding: 18 }}>
          <header className="partner-dashboard-heading"><div className="partner-heading-icon">🏪</div><div><h1>ศูนย์จัดการร้านค้า</h1><p>{currentShop.name}</p></div></header>
          <div className="partner-tabs" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 7, margin: '12px 0 18px', position: 'sticky', top: 0, zIndex: 15, background: '#fff7fb', padding: '8px 0' }}>
            {([{id:'orders',label:'📥 ออเดอร์'},{id:'menu',label:'🍱 เมนูอาหาร'},{id:'income',label:'💰 รายรับ'},{id:'profile',label:'🏪 โปรไฟล์ร้าน'}] as const).map(tab => <button key={tab.id} type="button" onClick={() => setPartnerTab(tab.id)} style={{ border: partnerTab === tab.id ? `2px solid ${theme.color}` : '1px solid #f0dce6', borderRadius: 12, padding: '11px 4px', background: partnerTab === tab.id ? '#fff0f6' : '#fff', color: partnerTab === tab.id ? theme.color : '#806b76', fontSize: 15, fontWeight: 850, cursor: 'pointer' }}>{tab.label}</button>)}
          </div>
          <div
            style={{
              ...cardStyle,
              background: 'linear-gradient(135deg, #fff 0%, #fff2f7 100%)',
              border: '1px solid #f1d9e3',
              padding: 18,
            }}
          >
            <div
              style={{
                color: '#b78b99',
                fontSize: 10,
                fontWeight: 800,
                letterSpacing: 1.7,
              }}
            >
              PARTNER DASHBOARD
            </div>
            <h3 style={{ margin: '7px 0 4px', color: '#59434b' }}>
              ยินดีต้อนรับ {currentShop.name}
            </h3>
            <p style={{ margin: 0, color: '#987f87', fontSize: 12 }}>
              จัดการคำสั่งซื้อ อัปเดตสถานะ และดูแลเมนูของร้านได้ที่นี่
            </p>
          </div>

          <div style={cardStyle}>
            <h3>{currentShop.name}</h3>
            <p style={{ color: '#999', fontSize: 13 }}>
              {currentShop.category} · {currentShop.description}
            </p>
          </div>

          {partnerTab === 'orders' && <><h3 style={{ color: '#59434b', margin: '24px 0 12px' }}>
            📥 คำสั่งซื้อจากลูกค้า
          </h3>
          {orders.filter((order) => order.shopId === currentShop.id).length ===
          0 ? (
            <div style={{ ...cardStyle, textAlign: 'center', color: '#999' }}>
              ยังไม่มีลูกค้าสั่งอาหาร
            </div>
          ) : (
            orders
              .filter((order) => order.shopId === currentShop.id)
              .map((order) => (
                <div key={order.id} style={cardStyle}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: 8,
                    }}
                  >
                    <b>ออเดอร์ #{String(order.id).slice(-7)}</b>
                    <b
                      style={{
                        color: order.status === 'ยกเลิก' ? '#c33' : theme.color,
                      }}
                    >
                      {order.status}
                    </b>
                  </div>
                  <p style={{ color: '#888', fontSize: 12 }}>
                    ลูกค้า: {order.customerEmail}
                  </p>
                  <p style={{ color: '#888', fontSize: 12 }}>
                    สั่งเมื่อ:{' '}
                    {new Date(order.createdAt).toLocaleString('th-TH')}
                  </p>
                  <p
                    style={{
                      color: theme.color,
                      fontSize: 13,
                      fontWeight: 800,
                    }}
                  >
                    เวลานัดรับ:{' '}
                    {order.pickupAt
                      ? new Date(order.pickupAt).toLocaleString('th-TH', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })
                      : 'ไม่ได้ระบุ'}
                  </p>
                  {order.items.map((item, index) => (
                    <div
                      key={`${order.id}-${item.cartId}-${index}`}
                      style={{
                        padding: '7px 0',
                        borderTop: '1px solid #f3e8ed',
                      }}
                    >
                      <b>{item.name}</b> · {item.price} บาท
                      {item.selectedOptions?.map((option, i) => (
                        <p
                          key={i}
                          style={{
                            margin: '3px 0',
                            color: '#888',
                            fontSize: 12,
                          }}
                        >
                          {option.groupTitle}: {option.choice}
                        </p>
                      ))}
                    </div>
                  ))}
                  <p style={{ fontWeight: 700, color: theme.color }}>
                    รวม {order.total} บาท
                  </p>
                  <label
                    style={{ display: 'block', fontSize: 12, marginBottom: 6 }}
                  >
                    อัปเดตสถานะอาหาร
                  </label>
                  <select
                    style={inputStyle}
                    value={order.status}
                    onChange={(event) =>
                      updateOrderStatus(
                        order.id,
                        event.target.value as OrderStatus
                      )
                    }
                  >
                    {(
                      [
                        'รอร้านยืนยัน',
                        'กำลังเตรียมอาหาร',
                        'พร้อมรับอาหาร',
                        'รับอาหารแล้ว',
                        'ยกเลิก',
                      ] as OrderStatus[]
                    ).map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>
              ))
          )}

          </> }
          {partnerTab === 'menu' && <><div style={cardStyle}>
            <h3>{editingFoodId === null ? 'เพิ่มเมนูอาหาร' : 'แก้ไขเมนูอาหาร'}</h3>
            <input
              style={inputStyle}
              placeholder="ชื่อเมนู"
              value={foodName}
              onChange={(e) => setFoodName(e.target.value)}
            />
            <input
              style={inputStyle}
              placeholder="ราคา (บาท)"
              type="number"
              value={foodPrice}
              onChange={(e) => setFoodPrice(e.target.value)}
            />
            <input
              style={inputStyle}
              placeholder="รายละเอียดเมนู (ไม่บังคับ)"
              value={foodDescription}
              onChange={(e) => setFoodDescription(e.target.value)}
            />

            <div className="food-image-upload">
              <label htmlFor="food-image-input">📷 รูปภาพอาหาร</label>
              <p>เลือกรูปอาหารจากโทรศัพท์หรือคอมพิวเตอร์ เพื่อให้ลูกค้าเห็นก่อนสั่ง</p>
              <input
                id="food-image-input"
                type="file"
                accept="image/*"
                onChange={changeFoodImage}
              />
              {foodImage ? (
                <div className="food-image-preview-wrap">
                  <img className="food-image-preview" src={foodImage} alt="ตัวอย่างรูปอาหาร" />
                  <button type="button" className="food-image-remove" onClick={() => setFoodImage('')}>ลบรูป</button>
                </div>
              ) : (
                <div className="food-image-empty">ยังไม่ได้เลือกรูปอาหาร</div>
              )}
            </div>

            <div
              style={{
                border: '1px solid #f0dce6',
                borderRadius: 12,
                padding: 14,
                margin: '4px 0 14px',
                background: '#fffafd',
              }}
            >
              <h4 style={{ margin: '0 0 6px', fontSize: 15 }}>
                ตัวเลือกเพิ่มเติมของเมนู
              </h4>
              <p
                style={{
                  color: '#888',
                  fontSize: 12,
                  lineHeight: 1.7,
                  margin: '0 0 12px',
                }}
              >
                สร้างหัวข้อตัวเลือกได้หลายหัวข้อ
                และเพิ่มตัวเลือกได้หลายรายการในแต่ละหัวข้อ เช่น ระดับความเผ็ด
                ซอส หรือท็อปปิง ลูกค้าเลือกคำตอบก่อนเพิ่มลงตะกร้า
              </p>
              <div
                style={{
                  padding: 13,
                  borderRadius: 12,
                  background: '#fff',
                  border: '1px solid #f0e4eb',
                  marginBottom: 10,
                }}
              >
                <label
                  style={{
                    display: 'block',
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#705b65',
                    marginBottom: 6,
                  }}
                >
                  ชื่อหัวข้อตัวเลือก
                </label>
                <input
                  style={inputStyle}
                  placeholder="เช่น เลือกระดับความเผ็ด"
                  value={optionGroupTitle}
                  onChange={(e) => setOptionGroupTitle(e.target.value)}
                />
                <label
                  style={{
                    display: 'block',
                    fontSize: 12,
                    fontWeight: 700,
                    color: '#705b65',
                    margin: '10px 0 7px',
                  }}
                >
                  ตัวเลือกของหัวข้อนี้
                </label>
                <div style={{ display: 'grid', gap: 8 }}>
                  {optionGroupChoices.map((choice, index) => (
                    <div
                      key={index}
                      style={{ display: 'flex', alignItems: 'center', gap: 8 }}
                    >
                      <span
                        style={{
                          width: 20,
                          height: 20,
                          border: '2px solid #d9c5d0',
                          borderRadius: '50%',
                          flex: '0 0 20px',
                        }}
                      />
                      <input
                        style={{ ...inputStyle, margin: 0, flex: 1 }}
                        placeholder={`ตัวเลือกที่ ${index + 1}`}
                        value={choice}
                        onChange={(e) =>
                          setOptionGroupChoices((previous) =>
                            previous.map((item, i) =>
                              i === index ? e.target.value : item
                            )
                          )
                        }
                      />
                      <button
                        type="button"
                        aria-label="ลบตัวเลือก"
                        disabled={optionGroupChoices.length <= 1}
                        onClick={() =>
                          setOptionGroupChoices((previous) =>
                            previous.filter((_, i) => i !== index)
                          )
                        }
                        style={{
                          border: 0,
                          borderRadius: 8,
                          padding: '9px 11px',
                          background:
                            optionGroupChoices.length <= 1
                              ? '#f5f5f5'
                              : '#fff0f3',
                          color: '#c44',
                          cursor:
                            optionGroupChoices.length <= 1
                              ? 'not-allowed'
                              : 'pointer',
                        }}
                      >
                        ลบ
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setOptionGroupChoices((previous) => [...previous, ''])
                  }
                  style={{ ...outlineButton, marginTop: 9, width: '100%' }}
                >
                  + เพิ่มตัวเลือกอีกข้อ
                </button>
              </div>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 9,
                  margin: '2px 0 12px',
                  color: '#624b54',
                  fontSize: 13,
                }}
              >
                <input
                  type="checkbox"
                  checked={optionGroupRequired}
                  onChange={(e) => setOptionGroupRequired(e.target.checked)}
                />
                บังคับให้ลูกค้าเลือกหัวข้อนี้
              </label>
              <button
                type="button"
                style={{ ...outlineButton, marginBottom: 12 }}
                onClick={addOptionGroup}
              >
                + เพิ่มหัวข้อตัวเลือก
              </button>
              {optionGroups.length > 0 && (
                <div style={{ display: 'grid', gap: 8 }}>
                  <p
                    style={{
                      margin: '0 0 2px',
                      color: '#806b76',
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    ตัวเลือกที่เพิ่มไว้ ({optionGroups.length} หัวข้อ)
                  </p>
                  {optionGroups.map((group) => (
                    <div
                      key={group.id}
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        padding: 10,
                        borderRadius: 9,
                        background: '#fff',
                        border: '1px solid #f1e5eb',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                        <b style={{ fontSize: 13 }}>{group.title}</b>
                        <div style={{ display: 'grid', gap: 4, marginTop: 7 }}>
                          {group.choices.map((choice, choiceIndex) => (
                            <div
                              key={`${group.id}-${choiceIndex}`}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 7,
                                color: '#776771',
                                fontSize: 12,
                              }}
                            >
                              <span
                                style={{
                                  width: 15,
                                  height: 15,
                                  border: '1.5px solid #d9c5d0',
                                  borderRadius: '50%',
                                  display: 'inline-flex',
                                  flex: '0 0 15px',
                                }}
                              />
                              {choice}
                            </div>
                          ))}
                        </div>
                        <span
                          style={{
                            display: 'inline-block',
                            marginTop: 5,
                            fontSize: 11,
                            color:
                              group.required === false ? '#888' : theme.color,
                            fontWeight: 700,
                          }}
                        >
                          {group.required === false
                            ? 'ไม่บังคับตอบ'
                            : 'บังคับตอบ'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setOptionGroups((previous) =>
                            previous.filter((item) => item.id !== group.id)
                          )
                        }
                        style={{
                          border: 0,
                          borderRadius: 8,
                          padding: '8px 11px',
                          color: '#c33',
                          background: '#fff0f3',
                          cursor: 'pointer',
                        }}
                      >
                        ลบหัวข้อ
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <button style={buttonStyle} onClick={addFood}>
              {editingFoodId === null ? '+ เพิ่มเมนู' : 'บันทึกการแก้ไขเมนู'}
            </button>
            {editingFoodId !== null && <button type="button" style={{ ...outlineButton, marginTop: 9 }} onClick={() => { setEditingFoodId(null); setFoodName(''); setFoodPrice(''); setFoodDescription(''); setFoodImage(''); setOptionGroups([]); }}>ยกเลิกการแก้ไข</button>}
          </div>

          <h3>เมนูของร้าน</h3>
          {currentShop.foods.length === 0 ? (
            <div style={{ ...cardStyle, textAlign: 'center', color: '#999' }}>
              ยังไม่มีเมนูอาหาร
            </div>
          ) : (
            currentShop.foods.map((food) => (
              <div
                key={food.id}
                style={{
                  ...cardStyle,
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <div style={{ minWidth: 0, flex: '1 1 180px' }}>
                  <b>{food.name}</b>
                  <p style={{ color: theme.color }}>{food.price} บาท</p>
                  {(food.optionGroups || []).map((group) => (
                    <p
                      key={group.id}
                      style={{
                        color: '#888',
                        fontSize: 12,
                        margin: '4px 0',
                        lineHeight: 1.5,
                      }}
                    >
                      {group.title} (
                      {group.required === false ? 'ไม่บังคับ' : 'บังคับ'}):{' '}
                      {group.choices.join(' / ')}
                    </p>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                <button type="button" onClick={() => editFood(food)} style={{ border: 'none', background: '#fff0f6', color: '#b83f78', borderRadius: 8, padding: 9, cursor: 'pointer' }}>แก้ไข</button>
                <button
                  onClick={() => deleteFood(food.id)}
                  style={{
                    border: 'none',
                    background: '#ffe4ef',
                    color: '#d33',
                    borderRadius: 8,
                    padding: 9,
                    cursor: 'pointer',
                  }}
                >
                  ลบ
                </button>
                </div>
              </div>
            ))
          )}

          </> }
          {partnerTab === 'income' && <section style={{ display: 'grid', gap: 12 }}>
            <div style={cardStyle}><p style={{ margin: 0, color: '#888', fontSize: 13 }}>รายรับจากออเดอร์ที่ไม่ถูกยกเลิก</p><h2 style={{ color: theme.color, margin: '8px 0' }}>฿{orders.filter(o => o.shopId === currentShop.id && o.status !== 'ยกเลิก').reduce((sum,o) => sum + o.total,0).toLocaleString('th-TH')}</h2><small style={{ color: '#999' }}>คำนวณจากรายการสั่งซื้อในระบบทดลอง</small></div>
            <div style={cardStyle}><h3>ประวัติรายรับ</h3>{orders.filter(o => o.shopId === currentShop.id && o.status !== 'ยกเลิก').length === 0 ? <p style={{ color:'#999' }}>ยังไม่มีรายรับ</p> : orders.filter(o => o.shopId === currentShop.id && o.status !== 'ยกเลิก').map(o => <div key={o.id} style={{ padding:'12px 0', borderBottom:'1px solid #f3e8ed' }}><b>ออเดอร์ #{String(o.id).slice(-7)}</b><b style={{ float:'right', color:theme.color }}>+฿{o.total.toLocaleString('th-TH')}</b><p style={{ margin:'5px 0 0', color:'#888', fontSize:12 }}>{new Date(o.createdAt).toLocaleString('th-TH')} · {o.status}</p></div>)}</div>
          </section>}
          {partnerTab === 'profile' && <section className="partner-profile-card" style={cardStyle}><h2>โปรไฟล์ร้านค้า</h2><p style={{ color:'#888', fontSize:13 }}>รูปนี้จะแสดงเป็นภาพแบรนด์บนหน้าร้านของลูกค้า</p><div style={{ width:'100%', height:170, borderRadius:14, overflow:'hidden', background:'#fff0f6', display:'grid', placeItems:'center', fontSize:50, marginBottom:12 }}>{shopImage ? <img src={shopImage} alt="รูปแบรนด์ร้าน" style={{ width:'100%', height:'100%', objectFit:'cover' }} /> : '🏪'}</div><label style={{ display:'block', fontSize:13, marginBottom:6 }}>รูปแบรนด์ / รูปร้าน</label><input type="file" accept="image/*" onChange={changeShopImage} style={inputStyle} /><label style={{ display:'block', fontSize:13, marginBottom:6 }}>ชื่อร้าน</label><input style={inputStyle} value={shopNameDraft} onChange={e=>setShopNameDraft(e.target.value)} /><label style={{ display:'block', fontSize:13, marginBottom:6 }}>รายละเอียดร้าน</label><textarea style={{ ...inputStyle, minHeight:85 }} value={shopDescriptionDraft} onChange={e=>setShopDescriptionDraft(e.target.value)} /><button style={buttonStyle} onClick={saveShopProfile}>บันทึกโปรไฟล์ร้าน</button></section>}
          <button
            style={{ ...buttonStyle, background: '#888', marginTop: 12 }}
            onClick={logout}
          >
            ออกจากระบบร้านค้า
          </button>
          <button
            style={{ ...buttonStyle, background: '#c94b5b', marginTop: 10 }}
            onClick={() => deleteShop(currentShop.id)}
          >
            ลบร้านค้าของฉัน
          </button>
        </main>
      )}

      {/* ADMIN DASHBOARD */}
      {page === 'admin-home' && (
        <main style={{ maxWidth: 850, margin: '0 auto', padding: 18 }}>
          {pageTitle('🔐 Admin Dashboard', 'จัดการร้านค้าและคำขอสมัคร')}

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 12,
            }}
          >
            <div style={cardStyle}>
              <p style={{ color: '#999', fontSize: 13 }}>ร้านค้าทั้งหมด</p>
              <h2 style={{ color: theme.color }}>{shops.length}</h2>
            </div>
            <div style={cardStyle}>
              <p style={{ color: '#999', fontSize: 13 }}>รออนุมัติ</p>
              <h2 style={{ color: theme.color }}>{pendingShops.length}</h2>
            </div>
          </div>

          <h3>คำขอสมัครร้านค้า</h3>
          {pendingShops.length === 0 ? (
            <div style={{ ...cardStyle, textAlign: 'center', color: '#999' }}>
              📭 ไม่มีร้านค้ารออนุมัติ
            </div>
          ) : (
            pendingShops.map((shop) => (
              <div key={shop.id} style={cardStyle}>
                <h3>{shop.name}</h3>
                <p style={{ color: '#888', fontSize: 13 }}>
                  เจ้าของร้าน: {shop.owner}
                </p>
                <p style={{ color: '#888', fontSize: 13 }}>
                  อีเมล: {shop.email}
                </p>
                <p style={{ color: '#888', fontSize: 13 }}>
                  หมวดหมู่: {shop.category}
                </p>
                <div style={{ display: 'flex', gap: 9 }}>
                  <button
                    style={{ ...buttonStyle, flex: 1 }}
                    onClick={() => approveShop(shop.id)}
                  >
                    อนุมัติ
                  </button>
                  <button
                    style={{ ...buttonStyle, flex: 1, background: '#888' }}
                    onClick={() => rejectShop(shop.id)}
                  >
                    ปฏิเสธ
                  </button>
                </div>
              </div>
            ))
          )}

          <h3>ร้านค้าที่อนุมัติแล้ว</h3>
          {approvedShops.length === 0 ? (
            <div style={{ ...cardStyle, textAlign: 'center', color: '#999' }}>
              ยังไม่มีร้านค้าที่ได้รับอนุมัติ
            </div>
          ) : (
            approvedShops.map((shop) => (
              <div key={shop.id} style={cardStyle}>
                <b>{shop.name}</b>
                <p style={{ color: '#999', fontSize: 13 }}>
                  {shop.category} · {shop.email}
                </p>
                <button
                  style={{
                    ...buttonStyle,
                    background: '#c94b5b',
                    marginTop: 8,
                  }}
                  onClick={() => deleteShop(shop.id)}
                >
                  ลบร้านค้านี้
                </button>
              </div>
            ))
          )}

          <button
            style={{ ...buttonStyle, background: '#888', marginTop: 12 }}
            onClick={logout}
          >
            ออกจากระบบแอดมิน
          </button>
        </main>
      )}

      {/* BOTTOM NAVIGATION: มีตะกร้าที่นี่ที่เดียว */}
      {showBottomNav && !customizingFood && (
        <nav
          className="mobile-bottom-nav"
          style={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            height: 'calc(76px + env(safe-area-inset-bottom))',
            boxSizing: 'border-box',
            padding: '7px 8px',
            paddingBottom: 'calc(7px + env(safe-area-inset-bottom))',
            gap: 6,
            background: 'rgba(255,255,255,0.98)',
            borderTop: '1px solid #f0e1e8',
            boxShadow: '0 -4px 18px #0000000a',
            display: 'flex',
            justifyContent: 'space-evenly',
            alignItems: 'center',
            zIndex: 20,
          }}
        >
          {[
            { id: 'home', icon: '🏠', label: 'หน้าหลัก' },
            { id: 'cart', icon: '🛒', label: 'ตะกร้า' },
            { id: 'orders', icon: '🧾', label: 'ประวัติ' },
            { id: 'profile', icon: '👤', label: 'โปรไฟล์' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setPage(tab.id as Page)}
              style={{
                flex: '1 1 0',
                width: '25%',
                minWidth: 0,
                maxWidth: 170,
                background:
                  page === tab.id ? `${theme.color}10` : 'transparent',
                border: 'none',
                color: page === tab.id ? theme.color : '#999',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 6,
                fontSize: 12,
                fontWeight: page === tab.id ? 700 : 500,
                lineHeight: 1.3,
                minHeight: 56,
                justifyContent: 'center',
                borderRadius: 14,
                padding: '5px 3px',
                boxSizing: 'border-box',
              }}
            >
              <span
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  fontSize: 22,
                  lineHeight: 1.1,
                }}
              >
                {tab.icon}
                {tab.id === 'cart' && cart.length > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -7,
                      right: -12,
                      minWidth: 17,
                      height: 17,
                      padding: '0 4px',
                      display: 'grid',
                      placeItems: 'center',
                      borderRadius: 20,
                      background: '#e94b91',
                      color: 'white',
                      fontSize: 10,
                      fontWeight: 700,
                      lineHeight: 1,
                    }}
                  >
                    {cart.length}
                  </span>
                )}
              </span>
              {tab.label}
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
