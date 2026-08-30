
export interface User {
  id: string;
  name: string;
  email?: string;
  picture?: string;
  phoneNumber?: string;
  sessionId?: string;
}

export interface AppHistoryEntry {
  id: string;
  crop: string;
  type: 'fertilizer' | 'pesticide';
  name: string;
  date: string;
  dosage: string;
  notes?: string;
}

export interface FarmerProfile {
  language: string;
  lastSearches?: string[];
  user?: User;
  location?: string;
  district?: string;
  preferredCrops?: string[];
  voiceAssistEnabled?: boolean;
  soilHealthCardUrl?: string;
  soilHealthCardName?: string;
  soilHealthReport?: {
    ph: string;
    nitrogen: string;
    phosphorus: string;
    potassium: string;
    organicCarbon: string;
    zinc: string;
    soilType: string;
  };
  appHistory?: AppHistoryEntry[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  image?: string;
  videoUrl?: string;
  pdfUrl?: string;
  moreInfo?: string;
  videoPrompt?: string;
  sources?: Array<{ title: string; uri: string }>;
  isOffline?: boolean;
  status?: 'pending' | 'synced' | 'local_only';
}

export interface AppNotification {
  id: string;
  type: 'weather' | 'market' | 'alert' | 'admin';
  title: string;
  content: string;
  timestamp: Date;
  isRead: boolean;
}

export interface AdBanner {
  id: string;
  imageUrl: string;
  linkUrl: string;
  position: 'top' | 'bottom' | 'chat';
  isActive: boolean;
  title: string;
}

export interface AdminStats {
  totalUsers: number;
  activeUsers?: number;
  totalQueries?: number;
  activeAds: number;
  totalNotifications: number;
  systemHealth?: 'optimal' | 'degraded' | 'down';
  dailyUsers?: number;
  monthlyUsers?: number;
  sectionUsage?: Record<string, number>;
  historicalDAU?: Array<{ date: string; users: number }>;
  historicalMAU?: Array<{ month: string; users: number }>;
  userExpectations?: {
    summary: string;
    categories: Array<{ name: string; count: number; percentage: number }>;
    recommendations: string[];
  };
}

export interface AdminUser extends User {
  profile?: FarmerProfile;
  lastActive?: Date;
}
