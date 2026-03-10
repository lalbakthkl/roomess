export interface Purchase {
  id: string;
  amount: number;
  description: string;
  timestamp: number;
}

export interface Member {
  id: string;
  name: string;
  daysStayed: number;
  isRentMember: boolean;
  isMessMember: boolean;
  purchases: Purchase[];
}

export interface Settings {
  roomRent: number;
  messRatePerDay: number;
  monthName: string;
}

export interface MonthArchive {
  id: string;
  monthName: string;
  members: Member[];
  settings: Settings;
  totals: {
    rent: number;
    mess: number;
    purchases: number;
    balance: number;
  };
  timestamp: number;
}
