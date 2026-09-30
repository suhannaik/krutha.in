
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

export interface FarmProfile {
  id: string;
  userId: string;
  farmerName: string;
  state: string;
  district: string;
  taluk: string;
  village: string;
  crop: string;
  farmArea: string;
  cropAge: string;
  irrigationType: string;
  soilInfo?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type FarmMemoryEventType = 
  | 'problem'
  | 'observation'
  | 'treatment'
  | 'action'
  | 'follow-up'
  | 'result';

export type FarmMemoryStatus = 
  | 'open'
  | 'in_progress'
  | 'resolved'
  | 'monitoring';

export interface FarmMemory {
  id: string;
  userId: string;
  farmId: string;
  crop: string;
  eventType: FarmMemoryEventType;
  title: string;
  description: string;
  photoUrl?: string;
  guruAdvice?: string;
  actionTaken?: string;
  treatmentUsed?: string;
  followUpDate?: string;
  status: FarmMemoryStatus;
  result?: string;
  farmerNotes?: string;
  createdAt: string;
  updatedAt: string;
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

// ===============================================================
// KRUTHA PHASE 6A: SOIL INTELLIGENCE DATA FOUNDATION
// Strictly validated, raw laboratory & farmer-entered soil test records.
// No synthetic defaults, no inferred nutrients, no fake values.
// ===============================================================

export interface SoilRecord {
  id: string;
  userId: string;
  farmId: string;

  testDate: string; // YYYY-MM-DD format

  soilType?: string | null;

  ph?: number | null; // Unitless (standard scale 0 - 14)
  ec?: number | null; // Electrical Conductivity
  ecUnit?: string | null;

  organicCarbon?: number | null; // Organic Carbon
  organicCarbonUnit?: string | null;

  nitrogen?: number | null; // Available Nitrogen (N)
  nitrogenUnit?: string | null;

  phosphorus?: number | null; // Available Phosphorus (P)
  phosphorusUnit?: string | null;

  potassium?: number | null; // Available Potassium (K)
  potassiumUnit?: string | null;

  sulphur?: number | null; // Available Sulphur (S)
  sulphurUnit?: string | null;

  zinc?: number | null; // Available Zinc (Zn)
  zincUnit?: string | null;

  iron?: number | null; // Available Iron (Fe)
  ironUnit?: string | null;

  manganese?: number | null; // Available Manganese (Mn)
  manganeseUnit?: string | null;

  copper?: number | null; // Available Copper (Cu)
  copperUnit?: string | null;

  boron?: number | null; // Available Boron (B)
  boronUnit?: string | null;

  moisture?: number | null; // Soil Moisture
  moistureUnit?: string | null;

  laboratoryName?: string | null;
  testReportReference?: string | null;

  notes?: string | null;

  isOffline?: boolean;
  status?: 'synced' | 'local_only' | 'pending';

  createdAt: string;
  updatedAt: string;
}

export type CreateSoilRecordInput = Omit<SoilRecord, 'id' | 'createdAt' | 'updatedAt' | 'isOffline' | 'status'> & {
  id?: string;
};

export type UpdateSoilRecordInput = Partial<Omit<SoilRecord, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>;

