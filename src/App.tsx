import React, { useState, useEffect, createContext, useContext, useMemo } from 'react';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  onAuthStateChanged, 
  signOut, 
  User as FirebaseUser,
} from 'firebase/auth';
import { 
  doc, 
  setDoc, 
  getDoc, 
  serverTimestamp,
  collection,
  onSnapshot,
  query,
  orderBy,
  addDoc,
  deleteDoc,
  updateDoc
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { 
  User, 
  Users,
  Lock, 
  Phone, 
  LogOut, 
  UserPlus, 
  LogIn, 
  AlertCircle, 
  CheckCircle2,
  ArrowRight,
  Loader2,
  TrendingUp,
  Clock,
  Plus,
  Trash2,
  ChevronRight,
  Target,
  ShieldAlert,
  Settings,
  Newspaper,
  BarChart3,
  Globe,
  Edit3,
  Menu,
  X,
  Calculator,
  Bell,
  BellOff
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { isInternalAdmin } from './adminRegistry';

// --- Types ---
interface UserProfile {
  username: string;
  whatsapp: string;
  uid: string;
  createdAt: any;
  role?: 'admin' | 'user';
  status?: 'member' | 'non-member';
  notificationsEnabled?: boolean;
}

interface Signal {
  id: string;
  pair: string;
  type: 'BUY' | 'SELL';
  entry: string;
  tp: string;
  sl: string;
  status: 'ACTIVE' | 'TP' | 'SL' | 'CLOSED';
  timestamp: any;
}

interface NewsArticle {
  id: string;
  title: string;
  content: string;
  category: string;
  imageUrl?: string;
  timestamp: any;
}

interface MarketSentiment {
  id: string;
  currency: string;
  strength: number;
  order: number;
}

interface Broker {
  id: string;
  name: string;
  rating: number;
  spread: string;
  leverage: string;
  logoUrl?: string;
  link: string;
}

interface AuthContextType {
  user: FirebaseUser | null;
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  setError: (error: string | null) => void;
}

// --- Context ---
const AuthContext = createContext<AuthContextType | undefined>(undefined);

const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

// --- Components ---
const RiskCalculator = () => {
  const [params, setParams] = useState({
    accountCurrency: 'USD',
    balance: 0,
    risk: 0,
    stopLoss: 0,
    pair: 'GBPUSD',
    askPrice: 0 // Conversion rate if quote != acc
  });

  const [result, setResult] = useState({
    amount: 0,
    units: 0,
    standardLots: 0,
    miniLots: 0,
    microLots: 0
  });

  const getQuoteCurrency = (pair: string) => {
    // For simplicity, standard 6-char pairs
    return pair.length === 6 ? pair.slice(3) : pair.split('/')[1] || '';
  };

  const needsConversion = useMemo(() => {
    const quote = getQuoteCurrency(params.pair);
    return quote !== params.accountCurrency;
  }, [params.pair, params.accountCurrency]);

  const conversionLabel = useMemo(() => {
    const quote = getQuoteCurrency(params.pair);
    // If quote is CHF and acc is USD, we need USD/CHF
    // If quote is USD and acc is EUR, we need EUR/USD
    return `Current ${params.accountCurrency}/${quote} Ask Price`;
  }, [params.pair, params.accountCurrency]);

  const calculate = () => {
    if (params.balance <= 0 || params.stopLoss <= 0) return;

    const riskAmount = (params.balance * params.risk) / 100;
    const quote = getQuoteCurrency(params.pair);
    const isJpy = quote === 'JPY' || params.pair.includes('JPY');
    const basePip = isJpy ? 0.01 : 0.0001;
    
    let pipValueInAcc;
    if (quote === params.accountCurrency) {
      pipValueInAcc = basePip;
    } else {
      // PipValueInAcc = basePip / Price(Acc/Quote)
      // Example: Acc=USD, Pair=GBP/CHF. PipValueInCHF = 0.0001. 
      // Need USD/CHF price to convert CHF to USD.
      // 1 USD = Price CHF -> 1 CHF = 1/Price USD.
      pipValueInAcc = basePip / (params.askPrice || 1);
    }

    const units = riskAmount / (params.stopLoss * pipValueInAcc);

    setResult({
      amount: riskAmount,
      units: Math.floor(units),
      standardLots: Number((units / 100000).toFixed(3)),
      miniLots: Number((units / 10000).toFixed(3)),
      microLots: Number((units / 1000).toFixed(3))
    });
  };

  useEffect(() => {
    calculate();
  }, [params]);

  return (
    <div className="bg-white p-8 md:p-12 rounded-container border border-border-main shadow-sm">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
        {/* Input Side */}
        <div className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2 text-left">
              <label className="text-sm font-bold text-[#334155]">Account Currency</label>
              <div className="relative">
                <select 
                  value={params.accountCurrency} 
                  onChange={e => setParams({...params, accountCurrency: e.target.value})}
                  className="w-full p-4 bg-[#f1f5f9] rounded-2xl outline-none border-none text-[#334155] font-bold appearance-none cursor-pointer"
                >
                  {['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF'].map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-[#334155]">
                  ▼
                </div>
              </div>
            </div>

            <div className="space-y-2 text-left">
              <label className="text-sm font-bold text-[#334155]">Account Balance</label>
              <input 
                type="number" 
                placeholder="0"
                value={params.balance || ''} 
                onChange={e => setParams({...params, balance: Number(e.target.value)})}
                className="w-full p-4 bg-[#f1f5f9] placeholder:text-gray-300 rounded-2xl outline-none border-none text-[#334155] font-bold"
              />
            </div>

            <div className="space-y-2 text-left">
              <label className="text-sm font-bold text-[#334155]">Risk Percentage</label>
              <input 
                type="number"
                placeholder="0"
                value={params.risk || ''} 
                onChange={e => setParams({...params, risk: Number(e.target.value)})}
                className="w-full p-4 bg-[#f1f5f9] placeholder:text-gray-300 rounded-2xl outline-none border-none text-[#334155] font-bold"
              />
            </div>

            <div className="space-y-2 text-left">
              <label className="text-sm font-bold text-[#334155]">Stop Loss (pips)</label>
              <input 
                type="number" 
                placeholder="0"
                value={params.stopLoss || ''} 
                onChange={e => setParams({...params, stopLoss: Number(e.target.value)})}
                className="w-full p-4 bg-[#f1f5f9] placeholder:text-gray-300 rounded-2xl outline-none border-none text-[#334155] font-bold"
              />
            </div>

            <div className="space-y-2 text-left">
              <label className="text-sm font-bold text-[#334155]">Currency Pair</label>
              <div className="relative">
                <select 
                  value={params.pair} 
                  onChange={e => setParams({...params, pair: e.target.value})}
                  className="w-full p-4 bg-[#334155] text-white rounded-2xl outline-none border-none font-bold appearance-none cursor-pointer"
                >
                  <optgroup label="Major Pair and Commodity">
                    <option value="XAUUSD">XAU/USD (Gold)</option>
                    <option value="EURUSD">EUR/USD</option>
                    <option value="GBPUSD">GBP/USD</option>
                    <option value="AUDUSD">AUD/USD</option>
                    <option value="NZDUSD">NZD/USD</option>
                    <option value="USDCHF">USD/CHF</option>
                    <option value="USDCAD">USD/CAD</option>
                    <option value="USDJPY">USD/JPY</option>
                  </optgroup>
                  <optgroup label="EUR Pairs">
                    <option value="EURGBP">EUR/GBP</option>
                    <option value="EURJPY">EUR/JPY</option>
                    <option value="EURAUD">EUR/AUD</option>
                    <option value="EURNZD">EUR/NZD</option>
                    <option value="EURCHF">EUR/CHF</option>
                    <option value="EURCAD">EUR/CAD</option>
                  </optgroup>
                  <optgroup label="GBP Pairs">
                    <option value="GBPJPY">GBP/JPY</option>
                    <option value="GBPAUD">GBP/AUD</option>
                    <option value="GBPNZD">GBP/NZD</option>
                    <option value="GBPCHF">GBP/CHF</option>
                    <option value="GBPCAD">GBP/CAD</option>
                  </optgroup>
                  <optgroup label="AUD Pairs">
                    <option value="AUDJPY">AUD/JPY</option>
                    <option value="AUDNZD">AUD/NZD</option>
                    <option value="AUDCHF">AUD/CHF</option>
                    <option value="AUDCAD">AUD/CAD</option>
                  </optgroup>
                  <optgroup label="NZD Pairs">
                    <option value="NZDJPY">NZD/JPY</option>
                    <option value="NZDCHF">NZD/CHF</option>
                    <option value="NZDCAD">NZD/CAD</option>
                  </optgroup>
                  <optgroup label="Other Crosses">
                    <option value="CHFJPY">CHF/JPY</option>
                    <option value="CADJPY">CAD/JPY</option>
                    <option value="CADCHF">CAD/CHF</option>
                  </optgroup>
                </select>
                <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-white">
                  ▼
                </div>
              </div>
            </div>

            {needsConversion && (
              <div className="space-y-2 text-left animate-in fade-in slide-in-from-top-2 duration-300">
                <label className="text-sm font-bold text-[#334155]">{conversionLabel}</label>
                <input 
                  type="number" 
                  step="0.0001"
                  placeholder="0"
                  value={params.askPrice || ''} 
                  onChange={e => setParams({...params, askPrice: Number(e.target.value)})}
                  className="w-full p-4 bg-[#f1f5f9] placeholder:text-gray-300 rounded-2xl outline-none border-none text-[#334155] font-bold"
                />
              </div>
            )}
          </div>
        </div>

        {/* Results Side */}
        <div className="space-y-8">
          <div className="flex items-center gap-3">
            <h3 className="text-4xl font-black text-[#334155]">Results</h3>
            <div className="w-10 h-10 bg-[#334155] text-white rounded-full flex items-center justify-center">
              <ArrowRight size={20} className="rotate-90" />
            </div>
          </div>

          <div className="space-y-8 border-t border-gray-100 pt-6">
            <div className="text-left">
              <p className="text-sm font-bold text-[#334155]">Amount at Risk</p>
              <span className="text-4xl font-extrabold text-[#334155]">{result.amount.toLocaleString()}</span>
            </div>

            <div className="text-left">
              <p className="text-sm font-bold text-[#334155]">Position Size (units)</p>
              <span className="text-4xl font-extrabold text-[#334155]">{result.units.toLocaleString()}</span>
            </div>

            <div className="text-left">
              <p className="text-sm font-bold text-[#334155]">Standard Lots</p>
              <span className="text-4xl font-extrabold text-[#334155]">{result.standardLots}</span>
            </div>

            <div className="text-left">
              <p className="text-sm font-bold text-[#334155]">Mini Lots</p>
              <span className="text-4xl font-extrabold text-[#334155]">{result.miniLots}</span>
            </div>

            <div className="text-left">
              <p className="text-sm font-bold text-[#334155]">Micro Lots</p>
              <span className="text-4xl font-extrabold text-[#334155]">{result.microLots}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const ErrorBoundary: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hasError, setHasError] = useState(false);
  const [errorInfo, setErrorInfo] = useState<string | null>(null);

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      if (event.error?.message && event.error.message.startsWith('{')) {
        setHasError(true);
        setErrorInfo(event.error.message);
      }
    };
    window.addEventListener('error', handleError);
    return () => window.removeEventListener('error', handleError);
  }, []);

  if (hasError) {
    const details = JSON.parse(errorInfo || '{}');
    return (
      <div className="min-h-screen bg-red-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-3xl shadow-xl max-w-md w-full border border-red-100">
          <div className="flex items-center gap-3 text-red-600 mb-4">
            <AlertCircle size={32} />
            <h1 className="text-2xl font-bold">System Error</h1>
          </div>
          <p className="text-gray-600 mb-6">
            A security or database error occurred. Please contact support if this persists.
          </p>
          <div className="bg-gray-50 p-4 rounded-xl text-xs font-mono text-gray-500 overflow-auto max-h-40">
            <pre>{JSON.stringify(details, null, 2)}</pre>
          </div>
          <button 
            onClick={() => window.location.reload()}
            className="mt-6 w-full py-3 bg-red-600 text-white rounded-full font-medium hover:bg-red-700 transition-colors"
          >
            Reload Application
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

const InputField: React.FC<{
  label: string;
  type: string;
  value: string;
  onChange: (val: string) => void;
  icon: React.ReactNode;
  placeholder: string;
  required?: boolean;
}> = ({ label, type, value, onChange, icon, placeholder, required }) => (
  <div className="space-y-2">
    <label className="text-[13px] font-semibold text-text-main ml-1">
      {label}
    </label>
    <div className="relative group">
      <div className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted group-focus-within:text-primary transition-colors">
        {icon}
      </div>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className="w-full pl-12 pr-4 py-3.5 bg-input-bg border-2 border-transparent rounded-auth focus:border-primary focus:bg-white outline-none transition-all text-text-main placeholder:text-text-muted/50"
      />
    </div>
  </div>
);

const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      
      // Clean up previous profile listener if it exists
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }

      if (firebaseUser) {
        unsubProfile = onSnapshot(doc(db, 'users', firebaseUser.uid), (docSnap) => {
          if (docSnap.exists()) {
            setProfile(docSnap.data() as UserProfile);
          } else {
            setProfile(null);
          }
          setLoading(false);
        }, (err) => {
          // If we get a permission error right after logout, it's expected and we can ignore it
          if (!auth.currentUser) {
            console.warn("Profile listener suppressed after logout");
          } else {
            console.error("Profile fetch error:", err);
          }
          setLoading(false);
        });
      } else {
        setProfile(null);
        setLoading(false);
      }
    });
    
    return () => {
      unsubscribeAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ user, profile, loading, error, setError }}>
      {children}
    </AuthContext.Provider>
  );
};

const Login = ({ onSwitch }: { onSwitch: () => void }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { setError } = useAuth();
  const [showRecovery, setShowRecovery] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const email = `${username.toLowerCase()}@memberportal.local`;
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  if (showRecovery) {
    return (
      <motion.div 
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        className="space-y-6"
      >
        <div className="space-y-2">
          <h2 className="text-[28px] font-bold text-text-main">Recovery</h2>
          <p className="text-text-muted text-sm">Enter your username to reset password</p>
        </div>
        <form className="space-y-4" onSubmit={(e) => {
          e.preventDefault();
          alert('Password reset link sent to your registered contact method (Simulated)');
          setShowRecovery(false);
        }}>
          <InputField
            label="Username"
            type="text"
            value={username}
            onChange={setUsername}
            icon={<User size={18} />}
            placeholder="Enter your username"
            required
          />
          <button
            type="submit"
            className="w-full py-4 bg-primary text-white rounded-auth font-semibold hover:bg-primary-hover transition-all flex items-center justify-center gap-2"
          >
            Send Reset Link
          </button>
        </form>
        <button 
          onClick={() => setShowRecovery(false)}
          className="w-full text-sm text-primary font-semibold hover:underline transition-colors"
        >
          Back to Login
        </button>
      </motion.div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="space-y-8"
    >
      <div className="space-y-2">
        <h2 className="text-[28px] font-bold text-text-main">Welcome Back</h2>
        <p className="text-text-muted text-sm">Sign in to access your portal</p>
      </div>

      <form onSubmit={handleLogin} className="space-y-5">
        <InputField
          label="Username"
          type="text"
          value={username}
          onChange={setUsername}
          icon={<User size={18} />}
          placeholder="Your unique username"
          required
        />
        <div className="space-y-1">
          <InputField
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            icon={<Lock size={18} />}
            placeholder="••••••••"
            required
          />
          <div className="flex justify-end">
            <button 
              type="button"
              onClick={() => setShowRecovery(true)}
              className="text-[12px] font-medium text-primary hover:underline transition-colors"
            >
              Forgot password?
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-4 bg-primary text-white rounded-auth font-semibold hover:bg-primary-hover transition-all flex items-center justify-center gap-2 disabled:opacity-70"
        >
          {loading ? <Loader2 className="animate-spin" /> : <LogIn size={18} />}
          {loading ? 'Signing in...' : 'Sign In'}
        </button>
      </form>

      <div className="text-center">
        <p className="text-sm text-text-muted">
          Don't have an account?{' '}
          <button 
            onClick={onSwitch}
            className="font-semibold text-primary hover:underline"
          >
            Create Account
          </button>
        </p>
      </div>
    </motion.div>
  );
};

const Register = ({ onSwitch }: { onSwitch: () => void }) => {
  const [username, setUsername] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { setError } = useAuth();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const email = `${username.toLowerCase()}@memberportal.local`;
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Create profile in Firestore
      const profileData: UserProfile = {
        username,
        whatsapp,
        uid: user.uid,
        createdAt: serverTimestamp(),
        role: (username.toLowerCase() === 'arjuna' || username.toLowerCase() === 'admin') ? 'admin' : 'user',
        status: 'non-member'
      };

      await setDoc(doc(db, 'users', user.uid), profileData);
    } catch (err: any) {
      setError(err.message || 'Registration failed. Username might be taken.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="space-y-8"
    >
      <div className="space-y-2">
        <h2 className="text-[28px] font-bold text-text-main">Create Account</h2>
        <p className="text-text-muted text-sm">Register with your WhatsApp number to get started.</p>
      </div>

      <form onSubmit={handleRegister} className="space-y-5">
        <InputField
          label="Username"
          type="text"
          value={username}
          onChange={setUsername}
          icon={<User size={18} />}
          placeholder="e.g. alex_smith"
          required
        />
        <InputField
          label="WhatsApp Number"
          type="tel"
          value={whatsapp}
          onChange={setWhatsapp}
          icon={<Phone size={18} />}
          placeholder="08XXXXXXXXX"
          required
        />
        <InputField
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          icon={<Lock size={18} />}
          placeholder="••••••••"
          required
        />

        <button
          type="submit"
          disabled={loading}
          className="w-full py-4 bg-primary text-white rounded-auth font-semibold hover:bg-primary-hover transition-all flex items-center justify-center gap-2 disabled:opacity-70"
        >
          {loading ? <Loader2 className="animate-spin" /> : <UserPlus size={18} />}
          {loading ? 'Creating Account...' : 'Register Now'}
        </button>
      </form>

      <div className="text-center">
        <p className="text-sm text-text-muted">
          Already have an account?{' '}
          <button 
            onClick={onSwitch}
            className="font-semibold text-primary hover:underline"
          >
            Login
          </button>
        </p>
      </div>
    </motion.div>
  );
};

const Dashboard = () => {
  const { profile, user, loading: authLoading } = useAuth();
  const [isRepairing, setIsRepairing] = useState(false);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [activeTab, setActiveTab] = useState<'news' | 'sentiment' | 'signals' | 'tools' | 'broker' | 'admin-news' | 'admin-sentiment' | 'admin-signals' | 'admin-broker' | 'admin-users'>('news');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    // Auto-open sidebar on mobile on initial load
    if (window.innerWidth < 768) {
      setIsSidebarOpen(true);
    }
  }, []);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [sentiments, setSentiments] = useState<MarketSentiment[]>([]);
  const [brokers, setBrokers] = useState<Broker[]>([]);
  
  const [showAddSignal, setShowAddSignal] = useState(false);
  const [newSignal, setNewSignal] = useState({ pair: '', type: 'BUY' as 'BUY' | 'SELL', entry: '', tp: '', sl: '' });
  
  const [newNews, setNewNews] = useState({ title: '', content: '', category: 'Market Analysis', imageUrl: '' });
  const [newSentiment, setNewSentiment] = useState({ currency: '', strength: 50, order: 0 });
  const [newBroker, setNewBroker] = useState({ name: '', rating: 5.0, spread: '', leverage: '', logoUrl: '', link: '' });

  const [deleteTarget, setDeleteTarget] = useState<{ id: string, type: string, label: string } | null>(null);

  const isUserAdmin = useMemo(() => {
    const fromProfile = profile?.role === 'admin';
    const fromRegistry = isInternalAdmin(profile?.username, user?.email);
    return fromProfile || fromRegistry;
  }, [profile, user]);

  useEffect(() => {
    if (user) {
      console.log("Current User:", user.email);
      console.log("Profile:", profile?.username, "Role:", profile?.role);
      console.log("Is Internal Admin:", isInternalAdmin(profile?.username, user?.email));
    }
    if (!user) return;

    // Auto-fix admin role if username is 'admin' or 'arjuna' but role is missing
    if (profile && isUserAdmin && profile.role !== 'admin') {
      const fixAdmin = async () => {
        try {
          console.log("Auto-fixing admin role for:", profile.username);
          await updateDoc(doc(db, 'users', profile.uid), { role: 'admin' });
        } catch (err) {
          console.error("Failed to auto-fix admin role:", err);
        }
      };
      fixAdmin();
    }

    // Signals
    const qSignals = query(collection(db, 'signals'), orderBy('timestamp', 'desc'));
    let isInitialLoad = true;
    
    const unsubSignals = onSnapshot(qSignals, (snapshot) => {
      const newSignals = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Signal[];
      setSignals(newSignals);

      // Handle Notifications for new signals
      if (!isInitialLoad && profile?.notificationsEnabled) {
        snapshot.docChanges().forEach((change) => {
          if (change.type === "added") {
            const signalData = change.doc.data() as Signal;
            if (Notification.permission === "granted") {
              new Notification("New Trading Signal! 📈", {
                body: `${signalData.type} ${signalData.pair} @ ${signalData.entry}\nTP: ${signalData.tp} | SL: ${signalData.sl}`,
                icon: "/favicon.ico"
              });
            }
          }
        });
      }
      isInitialLoad = false;
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'signals'));

    // News
    const qNews = query(collection(db, 'news'), orderBy('timestamp', 'desc'));
    const unsubNews = onSnapshot(qNews, (snapshot) => {
      setNews(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as NewsArticle[]);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'news'));

    // Sentiment
    const qSentiment = query(collection(db, 'sentiment'), orderBy('strength', 'desc'));
    const unsubSentiment = onSnapshot(qSentiment, (snapshot) => {
      setSentiments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as MarketSentiment[]);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'sentiment'));

    // Brokers
    const qBrokers = collection(db, 'brokers');
    const unsubBrokers = onSnapshot(qBrokers, (snapshot) => {
      setBrokers(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as Broker[]);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'brokers'));

    // All Users (Admin only)
    let unsubUsers = () => {};
    if (isUserAdmin) {
      const qUsers = query(collection(db, 'users'), orderBy('createdAt', 'desc'));
      unsubUsers = onSnapshot(qUsers, (snapshot) => {
        setAllUsers(snapshot.docs.map(doc => ({ ...doc.data() })) as UserProfile[]);
      }, (err) => handleFirestoreError(err, OperationType.LIST, 'users'));
    }

    return () => {
      unsubSignals();
      unsubNews();
      unsubSentiment();
      unsubBrokers();
      unsubUsers();
    };
  }, [user, profile, isUserAdmin]);

  const toggleNotifications = async () => {
    if (!profile) return;
    
    if (!profile.notificationsEnabled) {
      if (!("Notification" in window)) {
        alert("This browser does not support desktop notification");
        return;
      }

      // Special handling for Service Workers if needed in future
      // But for now, ensuring HTTPS and proper permission flow
      try {
        const permission = await Notification.requestPermission();
        if (permission === "granted") {
          await updateDoc(doc(db, 'users', profile.uid), { notificationsEnabled: true });
          
          // Test notification to ensure it works
          new Notification("Notifications Enabled! 🔔", {
            body: "You will now receive real-time trading signals.",
            icon: "/favicon.ico"
          });
        } else if (permission === "denied") {
          alert("Permission denied. Chrome requires you to manually enable notifications in the site settings (click the lock icon in the address bar).");
        }
      } catch (err) {
        // Fallback for older browsers that don't support promise-based requestPermission
        Notification.requestPermission((permission) => {
          if (permission === "granted") {
            updateDoc(doc(db, 'users', profile.uid), { notificationsEnabled: true });
          }
        });
      }
    } else {
      try {
        await updateDoc(doc(db, 'users', profile.uid), { notificationsEnabled: false });
      } catch (err) {
        console.error("Failed to update notification status:", err);
      }
    }
  };

  const handleAddSignal = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'signals'), { ...newSignal, status: 'ACTIVE', timestamp: serverTimestamp() });
      setShowAddSignal(false);
      setNewSignal({ pair: '', type: 'BUY', entry: '', tp: '', sl: '' });
    } catch (err) { handleFirestoreError(err, OperationType.CREATE, 'signals'); }
  };

  const handleAddNews = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'news'), { ...newNews, timestamp: serverTimestamp() });
      setNewNews({ title: '', content: '', category: 'Market Analysis', imageUrl: '' });
    } catch (err) { handleFirestoreError(err, OperationType.CREATE, 'news'); }
  };

  const handleAddSentiment = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'sentiment'), {
        currency: newSentiment.currency,
        strength: newSentiment.strength,
        order: 0 // No longer used for sorting but kept for schema compatibility
      });
      setNewSentiment({ currency: '', strength: 0, order: 0 });
    } catch (err) { handleFirestoreError(err, OperationType.CREATE, 'sentiment'); }
  };

  const handleAddBroker = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await addDoc(collection(db, 'brokers'), newBroker);
      setNewBroker({ name: '', rating: 5.0, spread: '', leverage: '', logoUrl: '', link: '' });
    } catch (err) { handleFirestoreError(err, OperationType.CREATE, 'brokers'); }
  };

  const handleDeleteSignal = (id: string) => {
    setDeleteTarget({ id, type: 'signals', label: 'this signal' });
  };

  const handleDeleteNews = (id: string) => {
    setDeleteTarget({ id, type: 'news', label: 'this news' });
  };

  const handleDeleteSentiment = (id: string) => {
    setDeleteTarget({ id, type: 'sentiment', label: 'this sentiment' });
  };

  const handleDeleteBroker = (id: string) => {
    setDeleteTarget({ id, type: 'brokers', label: 'this broker' });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteDoc(doc(db, deleteTarget.type, deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `${deleteTarget.type}/${deleteTarget.id}`);
    }
  };

  const updateSignalStatus = async (id: string, status: string) => {
    try {
      await updateDoc(doc(db, 'signals', id), { status });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `signals/${id}`);
    }
  };

  const updateUserStatus = async (uid: string, status: 'member' | 'non-member') => {
    try {
      await updateDoc(doc(db, 'users', uid), { status });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const SidebarItem = ({ id, label, icon: Icon }: { id: typeof activeTab, label: string, icon: any }) => (
    <button
      onClick={() => {
        setActiveTab(id);
        setIsSidebarOpen(false);
      }}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold transition-all ${
        activeTab === id 
          ? 'bg-primary text-white shadow-lg shadow-primary/20' 
          : 'text-text-muted hover:bg-primary/5 hover:text-primary'
      }`}
    >
      <Icon size={20} />
      <span className="text-sm">{label}</span>
    </button>
  );

  const handleRepairProfile = async (silent = false) => {
    if (!user?.email || isRepairing) return;
    setIsRepairing(true);
    try {
      const docRef = doc(db, 'users', user.uid);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        console.log("Profile already exists, skipping repair.");
        setIsRepairing(false);
        return;
      }

      const emailPrefix = user.email.split('@')[0];
      const username = emailPrefix.length < 3 ? `${emailPrefix}User` : emailPrefix.substring(0, 20);
      const profileData: UserProfile = {
        username,
        whatsapp: '6287777263625',
        uid: user.uid,
        createdAt: serverTimestamp(),
        role: isInternalAdmin(username, user.email) ? 'admin' : 'user',
        status: 'non-member'
      };
      await setDoc(docRef, profileData);
      if (!silent) alert('Profile repaired successfully! Welcome back.');
    } catch (err) {
      console.error("Repair failed:", err);
      if (!silent) alert("Failed to repair profile. Please contact support.");
    } finally {
      setIsRepairing(false);
    }
  };

  useEffect(() => {
    // Auto-repair if profile is missing after auth is ready
    if (!authLoading && !profile && user && !isRepairing) {
      console.log("Profile missing, triggering auto-repair...");
      handleRepairProfile(true);
    }
  }, [authLoading, profile, user]);

  if (authLoading || isRepairing || (!profile && user)) {
    return (
      <div className="min-h-screen bg-bg-main flex items-center justify-center">
        <div className="text-center space-y-4">
          <motion.div 
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            className="text-primary inline-block"
          >
            <Loader2 size={40} />
          </motion.div>
          <p className="text-text-muted font-medium">
            {isRepairing ? 'Finalizing your profile...' : 'Loading your profile...'}
          </p>
          {!authLoading && !profile && user && !isRepairing && (
            <p className="text-xs text-text-muted/60">This is taking longer than usual. Please wait...</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg-main flex flex-col md:flex-row relative overflow-hidden">
      {/* Mobile Header */}
      <div className="md:hidden bg-card-bg border-b border-border-main p-4 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white shadow-md">
            <TrendingUp size={18} />
          </div>
          <span className="text-lg font-bold text-text-main tracking-tight">ForexPro</span>
        </div>
        <button 
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="p-2 text-text-main hover:bg-gray-100 rounded-lg transition-colors"
        >
          {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {/* Sidebar Overlay */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 md:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-72 bg-card-bg border-r border-border-main p-6 flex flex-col gap-8 transition-transform duration-300 ease-in-out
        md:relative md:translate-x-0 md:w-64 md:z-auto
        ${isSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}
      `}>
        <div className="flex items-center justify-between px-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center text-white shadow-lg shadow-primary/20">
              <TrendingUp size={24} />
            </div>
            <span className="text-xl font-bold text-text-main tracking-tight">ForexPro</span>
          </div>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="md:hidden p-2 text-text-muted hover:bg-gray-100 rounded-lg"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 flex flex-col gap-6 overflow-y-auto pr-2 custom-scrollbar">
          <nav className="flex flex-col gap-2">
            <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest px-4 mb-1">Main Menu</p>
            <SidebarItem id="news" label="Dashboard" icon={Clock} />
            <SidebarItem id="sentiment" label="Sentiment Market" icon={TrendingUp} />
            <SidebarItem id="signals" label="Signal Forex" icon={Target} />
            <SidebarItem id="tools" label="Tools & Utility" icon={Calculator} />
            <SidebarItem id="broker" label="Broker" icon={ShieldAlert} />
          </nav>

          {isUserAdmin && (
            <nav className="flex flex-col gap-2">
              <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest px-4 mb-1">Admin Tools</p>
              <SidebarItem id="admin-users" label="User Management" icon={Users} />
              <SidebarItem id="admin-news" label="Manage News" icon={Newspaper} />
              <SidebarItem id="admin-sentiment" label="Manage Sentiment" icon={BarChart3} />
              <SidebarItem id="admin-signals" label="Manage Signals" icon={Edit3} />
              <SidebarItem id="admin-broker" label="Manage Brokers" icon={Globe} />
            </nav>
          )}
        </div>

        <div className="bg-gray-50 p-4 rounded-2xl space-y-3 mt-auto">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-primary/10 rounded-lg flex items-center justify-center text-primary">
              <User size={16} />
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-bold text-text-main truncate">{profile?.username}</p>
              <p className="text-[10px] text-text-muted uppercase font-bold tracking-widest">{profile?.role}</p>
            </div>
          </div>
          <button 
            onClick={() => signOut(auth)}
            className="w-full py-2 text-xs font-bold text-red-500 hover:bg-red-50 rounded-lg transition-colors flex items-center justify-center gap-2"
          >
            <LogOut size={14} />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-4 md:p-10 overflow-y-auto max-h-screen">
        <AnimatePresence mode="wait">
          {activeTab === 'news' && (
            <motion.div key="news" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2">
                  <h2 className="text-3xl font-bold text-text-main">Dashboard</h2>
                  <p className="text-text-muted">Welcome to FXN Member Area. Explore our tools and market analysis.</p>
                </div>
                <button
                  onClick={toggleNotifications}
                  className={`flex items-center gap-2 px-6 py-3 rounded-xl font-bold transition-all ${
                    profile?.notificationsEnabled 
                      ? 'bg-green-100 text-green-600 hover:bg-green-200' 
                      : 'bg-primary/10 text-primary hover:bg-primary/20'
                  }`}
                >
                  {profile?.notificationsEnabled ? <Bell size={18} /> : <BellOff size={18} />}
                  {profile?.notificationsEnabled ? 'Notifications Active' : 'Enable Notifications'}
                </button>
              </div>
              
              <div className="bg-card-bg p-12 rounded-container border border-border-main flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center text-primary">
                  <TrendingUp size={32} />
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-bold text-text-main">Market Overview Coming Soon</h3>
                  <p className="text-sm text-text-muted max-w-md">We are working on bringing you a customized market overview with real-time analytics.</p>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'sentiment' && (
            <motion.div key="sentiment" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8">
              <div className="space-y-2">
                <h2 className="text-3xl font-bold text-text-main">Currency Strength</h2>
                <p className="text-text-muted">Real-time relative strength of major currencies (Scale: -1 to 1).</p>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Strength Meter */}
                <div className="bg-card-bg p-8 rounded-container border border-border-main shadow-sm space-y-6">
                  <h3 className="text-lg font-bold text-text-main border-b border-border-main pb-4">Strength Meter</h3>
                  {sentiments.length === 0 ? (
                    <p className="text-text-muted italic">No sentiment data available.</p>
                  ) : (
                    sentiments.map(item => {
                      // Map -1 to 1 into 0% to 100% for the progress bar
                      const percentage = ((item.strength + 1) / 2) * 100;
                      return (
                        <div key={item.id} className="space-y-2">
                          <div className="flex justify-between items-end">
                            <span className="font-bold text-text-main">{item.currency}</span>
                            <span className="text-xs font-bold text-text-muted">{item.strength.toFixed(3)}</span>
                          </div>
                          <div className="h-3 bg-gray-100 rounded-full overflow-hidden relative">
                            {/* Center line for 0.0 */}
                            <div className="absolute left-1/2 top-0 bottom-0 w-px bg-gray-300 z-10"></div>
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${percentage}%` }}
                              transition={{ duration: 1, ease: "easeOut" }}
                              className={`h-full ${item.strength > 0.3 ? 'bg-green-500' : item.strength < -0.3 ? 'bg-red-500' : 'bg-blue-500'}`}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Recommendations */}
                <div className="bg-card-bg p-8 rounded-container border border-border-main shadow-sm space-y-6">
                  <h3 className="text-lg font-bold text-text-main border-b border-border-main pb-4">Pair Recommendations</h3>
                  {sentiments.length < 6 ? (
                    <p className="text-text-muted text-sm">Need at least 6 currencies to generate recommendations.</p>
                  ) : (
                    <div className="space-y-4">
                      {(() => {
                        const sortedData = [...sentiments].sort((a, b) => b.strength - a.strength);
                        
                        const recommendations: { pair: string, conviction: 'HIGH' | 'LOW', type: 'BUY' | 'SELL' }[] = [];
                        
                        // Standard Forex Pair Naming Logic
                        // This ensures we get EURUSD instead of USDEUR, etc.
                        const getStandardPair = (c1: string, c2: string, s1: number, s2: number) => {
                          const priority: { [key: string]: number } = {
                            'EUR': 1, 'GBP': 2, 'AUD': 3, 'NZD': 4, 'USD': 5, 'CAD': 6, 'CHF': 7, 'JPY': 8
                          };
                          
                          const p1 = priority[c1] || 99;
                          const p2 = priority[c2] || 99;
                          
                          if (p1 < p2) {
                            // c1 is base, c2 is quote
                            // If base is stronger than quote -> BUY
                            return { pair: `${c1}${c2}`, type: (s1 > s2 ? 'BUY' : 'SELL') as 'BUY' | 'SELL' };
                          } else {
                            // c2 is base, c1 is quote
                            // If base is stronger than quote -> BUY
                            return { pair: `${c2}${c1}`, type: (s2 > s1 ? 'BUY' : 'SELL') as 'BUY' | 'SELL' };
                          }
                        };
                        
                        if (sortedData.length >= 6) {
                          const s1 = sortedData[0];
                          const s2 = sortedData[1];
                          const s3 = sortedData[2];
                          const w1 = sortedData[sortedData.length - 1];
                          const w2 = sortedData[sortedData.length - 2];
                          const w3 = sortedData[sortedData.length - 3];

                          // High Conviction (Top 2 vs Bottom 2)
                          const h1 = getStandardPair(s1.currency, w1.currency, s1.strength, w1.strength);
                          const h2 = getStandardPair(s1.currency, w2.currency, s1.strength, w2.strength);
                          const h3 = getStandardPair(s2.currency, w1.currency, s2.strength, w1.strength);
                          const h4 = getStandardPair(s2.currency, w2.currency, s2.strength, w2.strength);
                          
                          recommendations.push({ ...h1, conviction: 'HIGH' });
                          recommendations.push({ ...h2, conviction: 'HIGH' });
                          recommendations.push({ ...h3, conviction: 'HIGH' });
                          recommendations.push({ ...h4, conviction: 'HIGH' });

                          // Low Conviction
                          const l1 = getStandardPair(s3.currency, w1.currency, s3.strength, w1.strength);
                          const l2 = getStandardPair(s3.currency, w2.currency, s3.strength, w2.strength);
                          const l3 = getStandardPair(s1.currency, w3.currency, s1.strength, w3.strength);
                          const l4 = getStandardPair(s2.currency, w3.currency, s2.strength, w3.strength);

                          recommendations.push({ ...l1, conviction: 'LOW' });
                          recommendations.push({ ...l2, conviction: 'LOW' });
                          recommendations.push({ ...l3, conviction: 'LOW' });
                          recommendations.push({ ...l4, conviction: 'LOW' });
                        }

                        return (
                          <div className="grid grid-cols-1 gap-3">
                            {recommendations.map((rec, idx) => (
                              <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-xl border border-gray-100">
                                <div className="flex flex-col">
                                  <span className="font-bold text-text-main">{rec.pair}</span>
                                  <span className={`text-[10px] font-bold ${rec.type === 'BUY' ? 'text-green-500' : 'text-red-500'}`}>
                                    {rec.type}
                                  </span>
                                </div>
                                <span className={`text-[10px] font-bold px-2 py-1 rounded-md ${
                                  rec.conviction === 'HIGH' ? 'bg-green-100 text-green-600' : 'bg-blue-100 text-blue-600'
                                }`}>
                                  {rec.conviction} CONVICTION
                                </span>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'signals' && (
            <motion.div key="signals" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-3xl font-bold text-text-main">Forex Signals</h2>
                  <p className="text-text-muted">High-probability trading setups.</p>
                </div>
                {profile?.status === 'non-member' && !isUserAdmin && (
                  <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-2xl flex items-center gap-3">
                    <AlertCircle className="text-yellow-600" size={20} />
                    <p className="text-sm text-yellow-800 font-medium">Upgrade to Member to view full signals.</p>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4">
                {profile?.status === 'non-member' && !isUserAdmin ? (
                  <div className="bg-card-bg p-12 rounded-container border border-border-main text-center space-y-6">
                    <div className="w-20 h-20 bg-primary/10 text-primary rounded-full flex items-center justify-center mx-auto">
                      <Lock size={40} />
                    </div>
                    <div className="max-w-md mx-auto space-y-2">
                      <h3 className="text-xl font-bold text-text-main">Exclusive Content</h3>
                      <p className="text-text-muted">Trading signals are only available for activated members. Please contact admin to upgrade your account.</p>
                    </div>
                    <a 
                      href={`https://wa.me/${allUsers.find(u => u.role === 'admin')?.whatsapp || '6287777263625'}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-8 py-3 bg-primary text-white rounded-xl font-bold hover:bg-primary-hover transition-all"
                    >
                      <Phone size={18} />
                      Contact Admin via WhatsApp
                    </a>
                  </div>
                ) : signals.length === 0 ? (
                  <div className="bg-card-bg p-12 rounded-container border border-dashed border-border-main text-center space-y-4">
                    <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto text-gray-300">
                      <Clock size={32} />
                    </div>
                    <p className="text-text-muted font-medium">Waiting for new signals...</p>
                  </div>
                ) : (
                  signals.map(signal => (
                    <motion.div key={signal.id} layout className="bg-card-bg p-6 rounded-container border border-border-main shadow-sm relative overflow-hidden">
                      <div className={`absolute top-0 left-0 w-1.5 h-full ${signal.type === 'BUY' ? 'bg-green-500' : 'bg-red-500'}`} />
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                        <div className="flex items-center gap-4">
                          <div className={`w-14 h-14 rounded-2xl flex flex-col items-center justify-center text-white font-bold ${signal.type === 'BUY' ? 'bg-green-500' : 'bg-red-500'}`}>
                            <span className="text-[10px] opacity-80 leading-none">{signal.type}</span>
                            <span className="text-lg leading-none mt-1">{signal.pair}</span>
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-lg font-bold text-text-main">{signal.pair}</span>
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${signal.status === 'ACTIVE' ? 'bg-blue-100 text-blue-600' : signal.status === 'TP' ? 'bg-green-100 text-green-600' : 'bg-gray-100 text-gray-600'}`}>
                                {signal.status}
                              </span>
                            </div>
                            <p className="text-xs text-text-muted flex items-center gap-1 mt-1">
                              <Clock size={12} /> {signal.timestamp?.toDate().toLocaleString()}
                            </p>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-8 text-center border-t sm:border-t-0 sm:border-l border-border-main pt-4 sm:pt-0 sm:pl-8">
                          <div className="space-y-1"><p className="text-[10px] font-bold text-text-muted uppercase tracking-widest">Entry</p><p className="text-sm font-bold text-text-main">{signal.entry}</p></div>
                          <div className="space-y-1"><p className="text-[10px] font-bold text-green-600 uppercase tracking-widest">TP</p><p className="text-sm font-bold text-green-600">{signal.tp}</p></div>
                          <div className="space-y-1"><p className="text-[10px] font-bold text-red-600 uppercase tracking-widest">SL</p><p className="text-sm font-bold text-red-600">{signal.sl}</p></div>
                        </div>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </motion.div>
          )}

          {activeTab === 'tools' && (
            <motion.div key="tools" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8">
              <div className="space-y-2">
                <h2 className="text-3xl font-bold text-text-main">Tools & Utility</h2>
                <p className="text-text-muted">Professional tools to enhance your trading performance.</p>
              </div>
              <RiskCalculator />
            </motion.div>
          )}

          {activeTab === 'broker' && (
            <motion.div key="broker" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-8">
              <div className="space-y-2">
                <h2 className="text-3xl font-bold text-text-main">Recommended Brokers</h2>
                <p className="text-text-muted">Trusted partners for your trading journey.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {brokers.length === 0 ? (
                  <p className="text-text-muted italic">No brokers listed.</p>
                ) : (
                  brokers.map(broker => (
                    <div key={broker.id} className="bg-card-bg p-6 rounded-container border border-border-main flex items-center gap-6 group hover:border-primary transition-colors">
                      <div className="w-20 h-20 bg-gray-50 rounded-2xl overflow-hidden shrink-0">
                        <img src={broker.logoUrl || `https://picsum.photos/seed/${broker.id}/200/200`} alt={broker.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                      </div>
                      <div className="flex-1 space-y-1">
                        <div className="flex justify-between items-start">
                          <h3 className="font-bold text-text-main text-lg">{broker.name}</h3>
                          <div className="flex items-center gap-1 text-yellow-500 text-xs font-bold"><CheckCircle2 size={12} /> {broker.rating}</div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[10px] font-bold text-text-muted uppercase tracking-widest">
                          <div>Spread: <span className="text-text-main">{broker.spread}</span></div>
                          <div>Leverage: <span className="text-text-main">{broker.leverage}</span></div>
                        </div>
                        <a href={broker.link} target="_blank" rel="noopener noreferrer" className="mt-3 block w-full py-2 bg-gray-50 text-primary text-xs text-center font-bold rounded-lg hover:bg-primary hover:text-white transition-all">
                          Register Now
                        </a>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          )}

          {/* Admin Views */}
          {activeTab === 'admin-news' && profile?.role === 'admin' && (
            <motion.div key="admin-news" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
              <h2 className="text-3xl font-bold text-text-main">Manage News</h2>
              <form onSubmit={handleAddNews} className="bg-card-bg p-6 rounded-container border border-border-main space-y-4">
                <input required className="w-full p-3 bg-input-bg rounded-xl outline-none" placeholder="News Title" value={newNews.title} onChange={e => setNewNews({...newNews, title: e.target.value})} />
                <textarea required className="w-full p-3 bg-input-bg rounded-xl outline-none h-32" placeholder="News Content" value={newNews.content} onChange={e => setNewNews({...newNews, content: e.target.value})} />
                <div className="grid grid-cols-2 gap-4">
                  <input className="p-3 bg-input-bg rounded-xl outline-none" placeholder="Category" value={newNews.category} onChange={e => setNewNews({...newNews, category: e.target.value})} />
                  <input className="p-3 bg-input-bg rounded-xl outline-none" placeholder="Image URL (optional)" value={newNews.imageUrl} onChange={e => setNewNews({...newNews, imageUrl: e.target.value})} />
                </div>
                <button type="submit" className="w-full py-4 bg-primary text-white rounded-xl font-bold">Publish News</button>
              </form>
              <div className="space-y-4">
                {news.map(item => (
                  <div key={item.id} className="bg-card-bg p-4 rounded-xl border border-border-main flex justify-between items-center">
                    <div><p className="font-bold">{item.title}</p><p className="text-xs text-text-muted">{item.category}</p></div>
                    <button 
                      onClick={() => handleDeleteNews(item.id)} 
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      title="Delete News"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'admin-sentiment' && profile?.role === 'admin' && (
            <motion.div key="admin-sentiment" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
              <h2 className="text-3xl font-bold text-text-main">Manage Sentiment</h2>
              <form onSubmit={handleAddSentiment} className="bg-card-bg p-6 rounded-container border border-border-main grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div className="space-y-1"><label className="text-xs font-bold uppercase">Currency</label><input required className="w-full p-2 bg-input-bg rounded-lg" placeholder="USD" value={newSentiment.currency} onChange={e => setNewSentiment({...newSentiment, currency: e.target.value.toUpperCase()})} /></div>
                <div className="space-y-1"><label className="text-xs font-bold uppercase">Composite Score (Decimal/Negative)</label><input type="number" step="0.001" required className="w-full p-2 bg-input-bg rounded-lg" value={isNaN(newSentiment.strength) ? '' : newSentiment.strength} onChange={e => setNewSentiment({...newSentiment, strength: e.target.value === '' ? NaN : parseFloat(e.target.value)})} /></div>
                <button type="submit" className="py-2 bg-primary text-white rounded-lg font-bold">Add</button>
              </form>
              <div className="space-y-2">
                {sentiments.map(item => (
                  <div key={item.id} className="bg-card-bg p-4 rounded-xl border border-border-main flex justify-between items-center">
                    <div className="flex gap-4 font-bold"><span>{item.currency}</span><span>{item.strength}</span></div>
                    <button 
                      onClick={() => handleDeleteSentiment(item.id)} 
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      title="Delete Sentiment"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'admin-signals' && profile?.role === 'admin' && (
            <motion.div key="admin-signals" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
              <div className="flex justify-between items-center">
                <h2 className="text-3xl font-bold text-text-main">Manage Signals</h2>
                <button onClick={() => setShowAddSignal(!showAddSignal)} className="px-4 py-2 bg-primary text-white rounded-xl font-bold flex items-center gap-2"><Plus size={18} /> New Signal</button>
              </div>
              {showAddSignal && (
                <form onSubmit={handleAddSignal} className="bg-card-bg p-6 rounded-container border-2 border-primary/20 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <input required className="p-2 bg-input-bg rounded-lg" placeholder="Pair" value={newSignal.pair} onChange={e => setNewSignal({...newSignal, pair: e.target.value.toUpperCase()})} />
                  <select className="p-2 bg-input-bg rounded-lg" value={newSignal.type} onChange={e => setNewSignal({...newSignal, type: e.target.value as 'BUY' | 'SELL'})}><option value="BUY">BUY</option><option value="SELL">SELL</option></select>
                  <input required className="p-2 bg-input-bg rounded-lg" placeholder="Entry" value={newSignal.entry} onChange={e => setNewSignal({...newSignal, entry: e.target.value})} />
                  <input required className="p-2 bg-input-bg rounded-lg" placeholder="TP" value={newSignal.tp} onChange={e => setNewSignal({...newSignal, tp: e.target.value})} />
                  <input required className="p-2 bg-input-bg rounded-lg" placeholder="SL" value={newSignal.sl} onChange={e => setNewSignal({...newSignal, sl: e.target.value})} />
                  <button type="submit" className="bg-primary text-white rounded-lg font-bold">Publish</button>
                </form>
              )}
              <div className="space-y-4">
                {signals.map(signal => (
                  <div key={signal.id} className="bg-card-bg p-4 rounded-xl border border-border-main flex justify-between items-center">
                    <div className="flex items-center gap-4">
                      <span className={`font-bold ${signal.type === 'BUY' ? 'text-green-500' : 'text-red-500'}`}>{signal.pair}</span>
                      <select className="text-xs p-1 bg-gray-50 rounded" value={signal.status} onChange={(e) => updateSignalStatus(signal.id, e.target.value)}>
                        <option value="ACTIVE">ACTIVE</option><option value="TP">TP</option><option value="SL">SL</option><option value="CLOSED">CLOSED</option>
                      </select>
                    </div>
                    <button 
                      onClick={() => handleDeleteSignal(signal.id)} 
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      title="Delete Signal"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'admin-users' && isUserAdmin && (
            <motion.div key="admin-users" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
              <div className="space-y-2">
                <h2 className="text-3xl font-bold text-text-main">User Management</h2>
                <p className="text-text-muted">Manage member activation and user roles.</p>
              </div>
              <div className="bg-card-bg rounded-container border border-border-main overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50 border-bottom border-border-main">
                        <th className="px-6 py-4 text-[10px] font-bold text-text-muted uppercase tracking-widest">Username</th>
                        <th className="px-6 py-4 text-[10px] font-bold text-text-muted uppercase tracking-widest">WhatsApp</th>
                        <th className="px-6 py-4 text-[10px] font-bold text-text-muted uppercase tracking-widest">Status</th>
                        <th className="px-6 py-4 text-[10px] font-bold text-text-muted uppercase tracking-widest">Role</th>
                        <th className="px-6 py-4 text-[10px] font-bold text-text-muted uppercase tracking-widest">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-main">
                      {allUsers.map(u => (
                        <tr key={u.uid} className="hover:bg-gray-50/50 transition-colors">
                          <td className="px-6 py-4 font-bold text-text-main">{u.username}</td>
                          <td className="px-6 py-4 text-sm text-text-muted">{u.whatsapp}</td>
                          <td className="px-6 py-4">
                            <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${u.status === 'member' ? 'bg-green-100 text-green-600' : 'bg-yellow-100 text-yellow-600'}`}>
                              {u.status?.toUpperCase()}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-xs font-medium text-text-muted">{u.role?.toUpperCase()}</td>
                          <td className="px-6 py-4">
                            {u.role !== 'admin' && (
                              <button 
                                onClick={() => updateUserStatus(u.uid, u.status === 'member' ? 'non-member' : 'member')}
                                className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                  u.status === 'member' 
                                    ? 'bg-red-50 text-red-600 hover:bg-red-100' 
                                    : 'bg-green-50 text-green-600 hover:bg-green-100'
                                }`}
                              >
                                {u.status === 'member' ? 'Deactivate' : 'Activate'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'admin-broker' && isUserAdmin && (
            <motion.div key="admin-broker" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
              <h2 className="text-3xl font-bold text-text-main">Manage Brokers</h2>
              <form onSubmit={handleAddBroker} className="bg-card-bg p-6 rounded-container border border-border-main grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input required className="p-3 bg-input-bg rounded-xl outline-none" placeholder="Broker Name" value={newBroker.name} onChange={e => setNewBroker({...newBroker, name: e.target.value})} />
                <input type="number" step="0.1" required className="p-3 bg-input-bg rounded-xl outline-none" placeholder="Rating (e.g. 4.9)" value={isNaN(newBroker.rating) ? '' : newBroker.rating} onChange={e => setNewBroker({...newBroker, rating: e.target.value === '' ? NaN : parseFloat(e.target.value)})} />
                <input required className="p-3 bg-input-bg rounded-xl outline-none" placeholder="Spread (e.g. From 0.0 pips)" value={newBroker.spread} onChange={e => setNewBroker({...newBroker, spread: e.target.value})} />
                <input required className="p-3 bg-input-bg rounded-xl outline-none" placeholder="Leverage (e.g. 1:500)" value={newBroker.leverage} onChange={e => setNewBroker({...newBroker, leverage: e.target.value})} />
                <input className="p-3 bg-input-bg rounded-xl outline-none" placeholder="Logo URL" value={newBroker.logoUrl} onChange={e => setNewBroker({...newBroker, logoUrl: e.target.value})} />
                <input required className="p-3 bg-input-bg rounded-xl outline-none" placeholder="Registration Link" value={newBroker.link} onChange={e => setNewBroker({...newBroker, link: e.target.value})} />
                <button type="submit" className="sm:col-span-2 py-4 bg-primary text-white rounded-xl font-bold">Add Broker</button>
              </form>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {brokers.map(broker => (
                  <div key={broker.id} className="bg-card-bg p-4 rounded-xl border border-border-main flex justify-between items-center">
                    <span className="font-bold">{broker.name}</span>
                    <button 
                      onClick={() => handleDeleteBroker(broker.id)} 
                      className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      title="Delete Broker"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Custom Delete Confirmation Modal */}
        <AnimatePresence>
          {deleteTarget && (
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="bg-white rounded-3xl p-8 max-w-sm w-full shadow-2xl border border-border-main text-center space-y-6"
              >
                <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto">
                  <Trash2 size={32} />
                </div>
                <div className="space-y-2">
                  <h3 className="text-xl font-bold text-text-main">Confirm Delete</h3>
                  <p className="text-text-muted">Are you sure you want to delete {deleteTarget.label}? This action cannot be undone.</p>
                </div>
                <div className="flex gap-3">
                  <button 
                    onClick={() => setDeleteTarget(null)}
                    className="flex-1 py-3 bg-gray-100 text-text-main rounded-full font-bold hover:bg-gray-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={confirmDelete}
                    className="flex-1 py-3 bg-red-500 text-white rounded-full font-bold hover:bg-red-600 transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
};

const AppContent = () => {
  const { user, loading, error, setError } = useAuth();
  const [isLogin, setIsLogin] = useState(true);

  if (loading) {
    return (
      <div className="min-h-screen bg-bg-main flex items-center justify-center">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          className="text-primary"
        >
          <Loader2 size={48} />
        </motion.div>
      </div>
    );
  }

  if (user) {
    return <Dashboard />;
  }

  return (
    <div className="min-h-screen bg-bg-main flex items-center justify-center p-6">
      <div className="max-w-[900px] w-full h-auto md:h-[600px] bg-card-bg rounded-container shadow-2xl shadow-black/5 border border-border-main grid grid-cols-1 md:grid-cols-2 overflow-hidden">
        {/* Hero Section */}
        <div className="bg-gradient-to-br from-primary to-[#a855f7] p-10 md:p-16 text-white flex flex-col justify-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="space-y-6"
          >
            <h1 className="text-[42px] font-extrabold leading-[1.1]">FXN Member Area</h1>
            <p className="text-lg opacity-90 leading-relaxed">
              Join our secure community in just a few seconds. No emails, no hassle, 100% free!
            </p>
          </motion.div>
        </div>

        {/* Form Section */}
        <div className="p-10 md:p-16 flex flex-col justify-center relative">
          <AnimatePresence mode="wait">
            {error && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 rounded-auth flex items-start gap-3 text-sm"
              >
                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-bold">Error</p>
                  <p className="opacity-90">{error}</p>
                </div>
                <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600">×</button>
              </motion.div>
            )}
          </AnimatePresence>

          {isLogin ? (
            <Login onSwitch={() => setIsLogin(false)} />
          ) : (
            <Register onSwitch={() => setIsLogin(true)} />
          )}
        </div>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ErrorBoundary>
  );
};

export default App;
