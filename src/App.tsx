import React, { useState, useEffect, useMemo } from 'react';
import { 
  Users, 
  Settings as SettingsIcon, 
  FileDown, 
  Plus, 
  Trash2, 
  Calculator as CalcIcon, 
  History, 
  UserPlus,
  Check,
  X,
  ChevronDown,
  ChevronUp,
  Calendar,
  DollarSign,
  TrendingDown,
  TrendingUp,
  CreditCard,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

import { Member, Purchase, Settings, MonthArchive } from './types';
import Calculator from './components/Calculator';
import ConfirmModal from './components/ConfirmModal';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const STORAGE_KEY = 'mess_room_expense_data';

export default function App() {
  // --- State ---
  const [members, setMembers] = useState<Member[]>([]);
  const [settings, setSettings] = useState<Settings>({
    roomRent: 0,
    messRatePerDay: 0,
    monthName: new Date().toLocaleString('default', { month: 'long', year: 'numeric' })
  });
  const [activeCalculator, setActiveCalculator] = useState<{ memberId: string; memberName: string } | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState<string | null>(null); // memberId
  const [archives, setArchives] = useState<MonthArchive[]>([]);
  const [showArchives, setShowArchives] = useState(false);
  const [confirmConfig, setConfirmConfig] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    variant?: 'danger' | 'warning' | 'info';
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {}
  });

  // --- Persistence ---
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const { members: savedMembers, settings: savedSettings, archives: savedArchives } = JSON.parse(saved);
        setMembers(savedMembers || []);
        setSettings(savedSettings || {
          roomRent: 0,
          messRatePerDay: 0,
          monthName: new Date().toLocaleString('default', { month: 'long', year: 'numeric' })
        });
        setArchives(savedArchives || []);
      } catch (e) {
        console.error('Failed to load data', e);
      }
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ members, settings, archives }));
  }, [members, settings, archives]);

  // --- Calculations ---
  const rentMembersCount = useMemo(() => members.filter(m => m.isRentMember).length, [members]);
  const rentPerMember = useMemo(() => rentMembersCount > 0 ? settings.roomRent / rentMembersCount : 0, [settings.roomRent, rentMembersCount]);

  const totalPurchasesAll = useMemo(() => 
    members.reduce((sum, m) => sum + m.purchases.reduce((pSum, p) => pSum + p.amount, 0), 0)
  , [members]);

  const totalMessDays = useMemo(() => 
    members.reduce((sum, m) => sum + (m.isMessMember ? m.daysStayed : 0), 0)
  , [members]);

  const dynamicMessRate = useMemo(() => 
    totalMessDays > 0 ? totalPurchasesAll / totalMessDays : 0
  , [totalPurchasesAll, totalMessDays]);

  const calculateMemberData = (member: Member) => {
    const rentShare = member.isRentMember ? rentPerMember : 0;
    const messAmount = member.isMessMember ? dynamicMessRate * member.daysStayed : 0;
    const totalPurchases = member.purchases.reduce((sum, p) => sum + p.amount, 0);
    const balance = rentShare + messAmount - totalPurchases;
    return { rentShare, messAmount, totalPurchases, balance };
  };

  const totals = useMemo(() => {
    return members.reduce((acc, m) => {
      const data = calculateMemberData(m);
      return {
        rent: acc.rent + data.rentShare,
        mess: acc.mess + data.messAmount,
        purchases: acc.purchases + data.totalPurchases,
        balance: acc.balance + data.balance
      };
    }, { rent: 0, mess: 0, purchases: 0, balance: 0 });
  }, [members, settings, rentPerMember]);

  // --- Actions ---
  const addMember = () => {
    const newMember: Member = {
      id: crypto.randomUUID(),
      name: `Member ${members.length + 1}`,
      daysStayed: 30,
      isRentMember: true,
      isMessMember: true,
      purchases: []
    };
    setMembers([...members, newMember]);
  };

  const removeMember = (id: string) => {
    setConfirmConfig({
      isOpen: true,
      title: 'Remove Member',
      message: 'Are you sure you want to remove this member? All their purchase history will be lost.',
      onConfirm: () => {
        setMembers(members.filter(m => m.id !== id));
        setConfirmConfig(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  const updateMember = (id: string, updates: Partial<Member>) => {
    setMembers(members.map(m => m.id === id ? { ...m, ...updates } : m));
  };

  const addPurchase = (memberId: string, amount: number, description: string) => {
    const purchase: Purchase = {
      id: crypto.randomUUID(),
      amount,
      description,
      timestamp: Date.now()
    };
    setMembers(members.map(m => m.id === memberId ? { ...m, purchases: [purchase, ...m.purchases] } : m));
  };

  const removePurchase = (memberId: string, purchaseId: string) => {
    setMembers(members.map(m => m.id === memberId ? { ...m, purchases: m.purchases.filter(p => p.id !== purchaseId) } : m));
  };

  const clearAllMembers = () => {
    setConfirmConfig({
      isOpen: true,
      title: 'Clear All Data',
      message: 'Are you sure you want to delete ALL members and data? This cannot be undone.',
      onConfirm: () => {
        setMembers([]);
        setConfirmConfig(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  const archiveMonth = () => {
    if (members.length === 0) {
      setConfirmConfig({
        isOpen: true,
        title: 'No Members',
        message: 'You need to add at least one member before you can archive a month.',
        variant: 'info',
        onConfirm: () => setConfirmConfig(prev => ({ ...prev, isOpen: false }))
      });
      return;
    }
    
    setConfirmConfig({
      isOpen: true,
      title: 'Archive Month',
      message: `Archive ${settings.monthName} and start a new month? This will clear current purchases but keep members.`,
      variant: 'info',
      onConfirm: () => {
        const newArchive: MonthArchive = {
          id: crypto.randomUUID(),
          monthName: settings.monthName,
          members: JSON.parse(JSON.stringify(members)), // Deep copy
          settings: { ...settings },
          totals: { ...totals },
          timestamp: Date.now()
        };
        
        setArchives([newArchive, ...archives]);
        
        // Reset for new month: clear purchases
        setMembers(members.map(m => ({ ...m, purchases: [] })));
        
        // Try to increment month name
        const [month, year] = settings.monthName.split(' ');
        if (month && year) {
          const date = new Date(`${month} 1, ${year}`);
          date.setMonth(date.getMonth() + 1);
          setSettings(prev => ({
            ...prev,
            monthName: date.toLocaleString('default', { month: 'long', year: 'numeric' })
          }));
        }
        setConfirmConfig(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  const deleteArchive = (id: string) => {
    setConfirmConfig({
      isOpen: true,
      title: 'Delete Archive',
      message: 'Are you sure you want to delete this archive record?',
      onConfirm: () => {
        setArchives(archives.filter(a => a.id !== id));
        setConfirmConfig(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    
    // Header
    doc.setFontSize(22);
    doc.setTextColor(37, 99, 235); // Blue-600
    doc.text('Mess & Room Expense Report', 14, 22);
    
    doc.setFontSize(12);
    doc.setTextColor(100, 116, 139); // Slate-500
    doc.text(`Month: ${settings.monthName}`, 14, 30);
    doc.text(`Room Rent: ${settings.roomRent.toFixed(2)} | Mess Rate: ${dynamicMessRate.toFixed(4)}/day`, 14, 38);

    // Table
    const tableData = members.map(m => {
      const data = calculateMemberData(m);
      return [
        m.name,
        m.isRentMember ? 'Yes' : 'No',
        m.daysStayed,
        data.rentShare.toFixed(2),
        data.messAmount.toFixed(2),
        data.totalPurchases.toFixed(2),
        data.balance.toFixed(2)
      ];
    });

    autoTable(doc, {
      startY: 45,
      head: [['Member Name', 'Rent Share?', 'Days', 'Rent Share', 'Mess Amount', 'Purchases', 'Net Balance']],
      body: tableData,
      foot: [['GRAND TOTALS', '', '', totals.rent.toFixed(2), totals.mess.toFixed(2), totals.purchases.toFixed(2), totals.balance.toFixed(2)]],
      theme: 'grid',
      headStyles: { 
        fillColor: [37, 99, 235], // Blue-600
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center'
      },
      footStyles: { 
        fillColor: [241, 245, 249], // Slate-100
        textColor: [15, 23, 42], // Slate-900
        fontStyle: 'bold',
        halign: 'right'
      },
      columnStyles: {
        0: { fontStyle: 'bold' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right', textColor: [16, 185, 129] }, // Emerald-500
        6: { halign: 'right', fontStyle: 'bold' }
      },
      didParseCell: (data) => {
        // Color the balance column based on value
        if (data.section === 'body' && data.column.index === 6) {
          const val = parseFloat(data.cell.text[0]);
          if (val < 0) {
            data.cell.styles.textColor = [16, 185, 129]; // Emerald-500 (Refundable)
          } else {
            data.cell.styles.textColor = [37, 99, 235]; // Blue-600 (To Pay)
          }
        }
      },
      styles: {
        fontSize: 10,
        cellPadding: 4,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252] // Slate-50
      }
    });

    doc.save(`Expense_Report_${settings.monthName.replace(/\s/g, '_')}.pdf`);
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white font-sans selection:bg-blue-500/30">
      {/* Confirm Modal */}
      <ConfirmModal
        isOpen={confirmConfig.isOpen}
        title={confirmConfig.title}
        message={confirmConfig.message}
        variant={confirmConfig.variant}
        onConfirm={confirmConfig.onConfirm}
        onCancel={() => setConfirmConfig(prev => ({ ...prev, isOpen: false }))}
      />

      {/* Header */}
      <header className="sticky top-0 z-40 bg-[#0A0A0A]/80 backdrop-blur-md border-b border-white/5 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-900/20">
              <Users className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight">Mess & Room Manager</h1>
              <p className="text-xs text-white/40 font-mono uppercase tracking-widest">{settings.monthName}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setShowArchives(!showArchives)}
              className={cn(
                "p-2.5 rounded-xl transition-all border",
                showArchives ? "bg-blue-600/20 border-blue-500 text-blue-400" : "hover:bg-white/5 text-white/60 hover:text-white border-transparent hover:border-white/10"
              )}
              title="View Past Months"
            >
              <History className="w-5 h-5" />
            </button>
            <button 
              onClick={() => setShowSettings(!showSettings)}
              className="p-2.5 hover:bg-white/5 rounded-xl transition-all text-white/60 hover:text-white border border-transparent hover:border-white/10"
            >
              <SettingsIcon className="w-5 h-5" />
            </button>
            <button 
              onClick={exportPDF}
              className="flex items-center gap-2 px-4 py-2.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl transition-all text-sm font-medium"
            >
              <FileDown className="w-4 h-4" />
              <span className="hidden sm:inline">Export PDF</span>
            </button>
            <button 
              onClick={addMember}
              className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 rounded-xl transition-all text-sm font-bold shadow-lg shadow-blue-900/20"
            >
              <UserPlus className="w-4 h-4" />
              <span className="hidden sm:inline">Add Member</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">
        {/* Settings Panel */}
        <AnimatePresence>
          {showSettings && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="bg-white/5 border border-white/10 rounded-2xl p-6 grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="space-y-2">
                  <label className="text-xs font-mono uppercase tracking-wider text-white/40 flex items-center gap-2">
                    <Calendar className="w-3 h-3" /> Month Name
                  </label>
                  <input 
                    type="text" 
                    value={settings.monthName}
                    onChange={(e) => setSettings({ ...settings, monthName: e.target.value })}
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-mono uppercase tracking-wider text-white/40 flex items-center gap-2">
                    <DollarSign className="w-3 h-3" /> Total Room Rent
                  </label>
                  <input 
                    type="number" 
                    value={settings.roomRent}
                    onChange={(e) => setSettings({ ...settings, roomRent: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-mono uppercase tracking-wider text-white/40 flex items-center gap-2">
                    <CreditCard className="w-3 h-3" /> Calculated Mess Rate
                  </label>
                  <div className="w-full bg-black/20 border border-white/5 rounded-xl px-4 py-3 text-blue-400 font-mono font-bold">
                    {dynamicMessRate.toFixed(4)} <span className="text-[10px] text-white/20 ml-2">/ DAY</span>
                  </div>
                  <p className="text-[10px] text-white/20 italic">Auto-calculated: Total Purchases / Total Days</p>
                </div>
                <div className="md:col-span-3 flex justify-between items-center pt-4 border-t border-white/5">
                  <button 
                    onClick={clearAllMembers}
                    className="flex items-center gap-2 px-4 py-2 text-red-400/60 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all text-sm font-medium"
                  >
                    <Trash2 className="w-4 h-4" />
                    Clear All Members
                  </button>
                  <button 
                    onClick={archiveMonth}
                    className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-500 rounded-xl transition-all text-sm font-bold shadow-lg shadow-blue-900/20"
                  >
                    <Calendar className="w-4 h-4" />
                    Close Month & Archive
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Archives Panel */}
        <AnimatePresence>
          {showArchives && (
            <motion.div 
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="bg-white/5 border border-white/10 rounded-2xl p-6 mb-8 space-y-4">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-mono uppercase tracking-widest text-white/40 flex items-center gap-2">
                    <History className="w-4 h-4" /> Past Month Records
                  </h3>
                  <button onClick={() => setShowArchives(false)} className="text-xs text-white/20 hover:text-white">Close</button>
                </div>
                
                {archives.length === 0 ? (
                  <div className="py-12 text-center border border-dashed border-white/10 rounded-xl">
                    <p className="text-sm text-white/20">No archived months yet.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {archives.map((archive) => (
                      <div key={archive.id} className="bg-black/40 border border-white/10 rounded-xl p-4 space-y-3 group">
                        <div className="flex items-center justify-between">
                          <h4 className="font-bold text-blue-400">{archive.monthName}</h4>
                          <button 
                            onClick={() => deleteArchive(archive.id)}
                            className="p-1.5 text-white/10 hover:text-red-400 transition-all opacity-0 group-hover:opacity-100"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[10px] font-mono uppercase tracking-wider text-white/40">
                          <div className="bg-white/5 p-2 rounded-lg">
                            <p>Rent</p>
                            <p className="text-white text-xs mt-1">{archive.totals.rent.toFixed(2)}</p>
                          </div>
                          <div className="bg-white/5 p-2 rounded-lg">
                            <p>Mess</p>
                            <p className="text-white text-xs mt-1">{archive.totals.mess.toFixed(2)}</p>
                          </div>
                          <div className="bg-white/5 p-2 rounded-lg">
                            <p>Purchases</p>
                            <p className="text-emerald-400 text-xs mt-1">{archive.totals.purchases.toFixed(2)}</p>
                          </div>
                          <div className="bg-white/5 p-2 rounded-lg">
                            <p>Balance</p>
                            <p className="text-blue-400 text-xs mt-1">{archive.totals.balance.toFixed(2)}</p>
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-white/5">
                          <span className="text-[10px] text-white/20">{archive.members.length} Members</span>
                          <button 
                            onClick={() => {
                              setConfirmConfig({
                                isOpen: true,
                                title: `${archive.monthName} Summary`,
                                message: `Total Rent: ${archive.totals.rent.toFixed(2)}\nTotal Mess: ${archive.totals.mess.toFixed(2)}\nTotal Purchases: ${archive.totals.purchases.toFixed(2)}\nNet Balance: ${archive.totals.balance.toFixed(2)}`,
                                variant: 'info',
                                onConfirm: () => setConfirmConfig(prev => ({ ...prev, isOpen: false }))
                              });
                            }}
                            className="text-[10px] text-blue-400 hover:underline"
                          >
                            View Summary
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Rent', value: settings.roomRent, icon: DollarSign, color: 'text-blue-400' },
            { label: 'Total Mess', value: totals.mess, icon: CreditCard, color: 'text-purple-400' },
            { label: 'Total Purchases', value: totals.purchases, icon: TrendingDown, color: 'text-emerald-400' },
            { label: 'Net Balance', value: totals.balance, icon: TrendingUp, color: 'text-orange-400' },
          ].map((stat, i) => (
            <div key={i} className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col justify-between h-32">
              <div className="flex items-center justify-between">
                <stat.icon className={cn("w-5 h-5", stat.color)} />
                <span className="text-[10px] font-mono uppercase tracking-widest text-white/30">Live Total</span>
              </div>
              <div>
                <p className="text-2xl font-bold tracking-tight">{stat.value.toLocaleString()}</p>
                <p className="text-xs text-white/40 font-medium">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Members List (Mobile: Cards, Desktop: Table) */}
        <div className="space-y-4">
          {/* Desktop Table View */}
          <div className="hidden md:block bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-white/5 border-b border-white/10">
                    <th className="px-6 py-4 text-xs font-mono uppercase tracking-wider text-white/40">Member Details</th>
                    <th className="px-6 py-4 text-xs font-mono uppercase tracking-wider text-white/40">Rent Share</th>
                    <th className="px-6 py-4 text-xs font-mono uppercase tracking-wider text-white/40">Mess Amount</th>
                    <th className="px-6 py-4 text-xs font-mono uppercase tracking-wider text-white/40">Purchases</th>
                    <th className="px-6 py-4 text-xs font-mono uppercase tracking-wider text-white/40">Net Payable</th>
                    <th className="px-6 py-4 text-xs font-mono uppercase tracking-wider text-white/40 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {members.map((member) => {
                    const data = calculateMemberData(member);
                    return (
                      <React.Fragment key={member.id}>
                        <tr className="hover:bg-white/[0.02] transition-colors group">
                          <td className="px-6 py-4">
                            <div className="space-y-3">
                              <input 
                                type="text" 
                                value={member.name}
                                onChange={(e) => updateMember(member.id, { name: e.target.value })}
                                className="bg-transparent border-none p-0 text-lg font-bold focus:ring-0 w-full placeholder:text-white/20"
                                placeholder="Enter Name"
                              />
                              <div className="flex items-center gap-4">
                                <label className="flex items-center gap-2 cursor-pointer group/check">
                                  <div 
                                    onClick={() => updateMember(member.id, { isRentMember: !member.isRentMember })}
                                    className={cn(
                                      "w-5 h-5 rounded-md border flex items-center justify-center transition-all",
                                      member.isRentMember ? "bg-blue-600 border-blue-600" : "border-white/20 hover:border-white/40"
                                    )}
                                  >
                                    {member.isRentMember && <Check className="w-3.5 h-3.5 text-white" />}
                                  </div>
                                  <span className="text-xs text-white/40 group-hover/check:text-white/60 transition-colors">Rent</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer group/check">
                                  <div 
                                    onClick={() => updateMember(member.id, { isMessMember: !member.isMessMember })}
                                    className={cn(
                                      "w-5 h-5 rounded-md border flex items-center justify-center transition-all",
                                      member.isMessMember ? "bg-purple-600 border-purple-600" : "border-white/20 hover:border-white/40"
                                    )}
                                  >
                                    {member.isMessMember && <Check className="w-3.5 h-3.5 text-white" />}
                                  </div>
                                  <span className="text-xs text-white/40 group-hover/check:text-white/60 transition-colors">Mess</span>
                                </label>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-white/40">Days:</span>
                                  <input 
                                    type="number" 
                                    value={member.daysStayed}
                                    onChange={(e) => updateMember(member.id, { daysStayed: parseInt(e.target.value) || 0 })}
                                    className="bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs w-16 focus:outline-none focus:ring-1 focus:ring-blue-500/50"
                                  />
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="space-y-1">
                              <p className="text-lg font-mono font-medium">{data.rentShare.toFixed(2)}</p>
                              <p className="text-[10px] text-white/30 uppercase tracking-widest">Shared Rent</p>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="space-y-1">
                              <p className="text-lg font-mono font-medium">{data.messAmount.toFixed(2)}</p>
                              <p className="text-[10px] text-white/30 uppercase tracking-widest">{member.daysStayed} Days × {dynamicMessRate.toFixed(2)}</p>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="space-y-1">
                                <p className="text-lg font-mono font-medium text-emerald-400">{data.totalPurchases.toFixed(2)}</p>
                                <button 
                                  onClick={() => setShowHistory(showHistory === member.id ? null : member.id)}
                                  className="text-[10px] text-white/30 hover:text-white/60 uppercase tracking-widest flex items-center gap-1 transition-colors"
                                >
                                  {member.purchases.length} Items {showHistory === member.id ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                </button>
                              </div>
                              <button 
                                onClick={() => setActiveCalculator({ memberId: member.id, memberName: member.name })}
                                className="p-2 bg-white/5 hover:bg-white/10 rounded-lg border border-white/10 transition-all"
                                title="Add Purchase"
                              >
                                <CalcIcon className="w-4 h-4 text-emerald-400" />
                              </button>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="space-y-1">
                              <p className={cn(
                                "text-xl font-mono font-bold",
                                data.balance < 0 ? "text-emerald-400" : "text-blue-400"
                              )}>
                                {data.balance.toFixed(2)}
                              </p>
                              <p className="text-[10px] text-white/30 uppercase tracking-widest">
                                {data.balance < 0 ? 'Refundable' : 'To Pay'}
                              </p>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <button 
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeMember(member.id);
                              }}
                              className="inline-flex items-center gap-2 px-3 py-2 hover:bg-red-500/10 rounded-xl transition-all text-white/40 hover:text-red-400 border border-white/5 hover:border-red-500/20 group/del cursor-pointer relative z-10"
                            >
                              <span className="text-[10px] uppercase tracking-widest font-bold opacity-0 group-hover/del:opacity-100 transition-opacity">Remove</span>
                              <Trash2 className="w-5 h-5" />
                            </button>
                          </td>
                        </tr>
                        
                        {/* Desktop Purchase History */}
                        <AnimatePresence>
                          {showHistory === member.id && (
                            <tr>
                              <td colSpan={6} className="px-6 py-0 bg-black/20">
                                <motion.div 
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  className="overflow-hidden"
                                >
                                  <div className="py-6 space-y-4">
                                    <div className="flex items-center justify-between">
                                      <h4 className="text-xs font-mono uppercase tracking-widest text-white/40 flex items-center gap-2">
                                        <History className="w-3 h-3" /> Purchase History
                                      </h4>
                                    </div>
                                    {member.purchases.length === 0 ? (
                                      <div className="py-8 text-center border border-dashed border-white/10 rounded-xl">
                                        <p className="text-sm text-white/20">No purchases recorded yet.</p>
                                      </div>
                                    ) : (
                                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                        {member.purchases.map((purchase) => (
                                          <div key={purchase.id} className="bg-white/5 border border-white/10 rounded-xl p-3 flex items-center justify-between group/item">
                                            <div>
                                              <p className="text-sm font-medium text-white">{purchase.description}</p>
                                              <p className="text-[10px] text-white/30 font-mono">{new Date(purchase.timestamp).toLocaleDateString()}</p>
                                            </div>
                                            <div className="flex items-center gap-3">
                                              <span className="text-sm font-mono font-bold text-emerald-400">{purchase.amount.toFixed(2)}</span>
                                              <button 
                                                onClick={() => removePurchase(member.id, purchase.id)}
                                                className="p-1.5 hover:bg-red-500/10 rounded-lg text-white/10 hover:text-red-400 transition-all opacity-0 group-hover/item:opacity-100"
                                              >
                                                <X className="w-3.5 h-3.5" />
                                              </button>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </motion.div>
                              </td>
                            </tr>
                          )}
                        </AnimatePresence>
                      </React.Fragment>
                    );
                  })}
                </tbody>
                {members.length > 0 && (
                  <tfoot>
                    <tr className="bg-white/5 font-bold">
                      <td className="px-6 py-6 text-sm uppercase tracking-widest text-white/40">Grand Totals</td>
                      <td className="px-6 py-6 text-xl font-mono">{totals.rent.toFixed(2)}</td>
                      <td className="px-6 py-6 text-xl font-mono">{totals.mess.toFixed(2)}</td>
                      <td className="px-6 py-6 text-xl font-mono text-emerald-400">{totals.purchases.toFixed(2)}</td>
                      <td className="px-6 py-6 text-xl font-mono text-blue-400">{totals.balance.toFixed(2)}</td>
                      <td className="px-6 py-6"></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Mobile Card View */}
          <div className="md:hidden space-y-4">
            {members.map((member) => {
              const data = calculateMemberData(member);
              return (
                <div key={member.id} className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden">
                  <div className="p-5 space-y-4">
                    {/* Header: Name & Delete */}
                    <div className="flex items-center justify-between gap-4">
                      <input 
                        type="text" 
                        value={member.name}
                        onChange={(e) => updateMember(member.id, { name: e.target.value })}
                        className="bg-transparent border-none p-0 text-xl font-bold focus:ring-0 flex-1 min-w-0 placeholder:text-white/20"
                        placeholder="Enter Name"
                      />
                      <button 
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeMember(member.id);
                        }}
                        className="flex-shrink-0 flex items-center gap-2 px-3 py-2 text-red-400/60 hover:text-red-400 transition-all bg-red-500/5 hover:bg-red-500/10 rounded-xl border border-red-500/10 cursor-pointer relative z-10"
                      >
                        <span className="text-[10px] font-bold uppercase tracking-widest">Remove</span>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Toggles & Days */}
                    <div className="flex flex-wrap items-center gap-4 py-2 border-y border-white/5">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <div 
                          onClick={() => updateMember(member.id, { isRentMember: !member.isRentMember })}
                          className={cn(
                            "w-5 h-5 rounded-md border flex items-center justify-center transition-all",
                            member.isRentMember ? "bg-blue-600 border-blue-600" : "border-white/20"
                          )}
                        >
                          {member.isRentMember && <Check className="w-3.5 h-3.5 text-white" />}
                        </div>
                        <span className="text-xs text-white/60">Rent</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <div 
                          onClick={() => updateMember(member.id, { isMessMember: !member.isMessMember })}
                          className={cn(
                            "w-5 h-5 rounded-md border flex items-center justify-center transition-all",
                            member.isMessMember ? "bg-purple-600 border-purple-600" : "border-white/20"
                          )}
                        >
                          {member.isMessMember && <Check className="w-3.5 h-3.5 text-white" />}
                        </div>
                        <span className="text-xs text-white/60">Mess</span>
                      </label>
                      <div className="flex items-center gap-2 ml-auto">
                        <span className="text-xs text-white/40">Days:</span>
                        <input 
                          type="number" 
                          value={member.daysStayed}
                          onChange={(e) => updateMember(member.id, { daysStayed: parseInt(e.target.value) || 0 })}
                          className="bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs w-14 text-center"
                        />
                      </div>
                    </div>

                    {/* Grid Stats */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-black/20 p-3 rounded-xl border border-white/5">
                        <p className="text-[10px] text-white/30 uppercase tracking-widest mb-1">Rent Share</p>
                        <p className="text-lg font-mono font-bold">{data.rentShare.toFixed(2)}</p>
                      </div>
                      <div className="bg-black/20 p-3 rounded-xl border border-white/5">
                        <p className="text-[10px] text-white/30 uppercase tracking-widest mb-1">Mess Amt</p>
                        <p className="text-lg font-mono font-bold">{data.messAmount.toFixed(2)}</p>
                      </div>
                      <div className="bg-black/20 p-3 rounded-xl border border-white/5 relative group">
                        <p className="text-[10px] text-white/30 uppercase tracking-widest mb-1">Purchases</p>
                        <div className="flex items-center justify-between">
                          <p className="text-lg font-mono font-bold text-emerald-400">{data.totalPurchases.toFixed(2)}</p>
                          <button 
                            onClick={() => setActiveCalculator({ memberId: member.id, memberName: member.name })}
                            className="p-1.5 bg-emerald-500/10 rounded-lg text-emerald-400"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className={cn(
                        "p-3 rounded-xl border",
                        data.balance < 0 ? "bg-emerald-500/5 border-emerald-500/10" : "bg-blue-500/5 border-blue-500/10"
                      )}>
                        <p className="text-[10px] text-white/30 uppercase tracking-widest mb-1">Net Payable</p>
                        <p className={cn(
                          "text-lg font-mono font-bold",
                          data.balance < 0 ? "text-emerald-400" : "text-blue-400"
                        )}>
                          {data.balance.toFixed(2)}
                        </p>
                      </div>
                    </div>

                    {/* History Toggle */}
                    <button 
                      onClick={() => setShowHistory(showHistory === member.id ? null : member.id)}
                      className="w-full py-2 bg-white/5 hover:bg-white/10 rounded-xl text-[10px] text-white/40 uppercase tracking-widest flex items-center justify-center gap-2 transition-colors"
                    >
                      <History className="w-3 h-3" />
                      {member.purchases.length} Purchase Items
                      {showHistory === member.id ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                    </button>
                  </div>

                  {/* Mobile Purchase History */}
                  <AnimatePresence>
                    {showHistory === member.id && (
                      <motion.div 
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="bg-black/40 border-t border-white/5 overflow-hidden"
                      >
                        <div className="p-5 space-y-3">
                          {member.purchases.length === 0 ? (
                            <p className="text-center text-xs text-white/20 py-4">No purchases yet.</p>
                          ) : (
                            member.purchases.map((purchase) => (
                              <div key={purchase.id} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                                <div>
                                  <p className="text-sm text-white">{purchase.description}</p>
                                  <p className="text-[10px] text-white/30">{new Date(purchase.timestamp).toLocaleDateString()}</p>
                                </div>
                                <div className="flex items-center gap-3">
                                  <span className="text-sm font-mono font-bold text-emerald-400">{purchase.amount.toFixed(2)}</span>
                                  <button 
                                    onClick={() => removePurchase(member.id, purchase.id)}
                                    className="p-1 text-red-400/40 hover:text-red-400"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>

        {members.length === 0 && (
          <div className="bg-white/5 border border-white/10 rounded-2xl py-20 text-center">
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center">
                <Users className="w-8 h-8 text-white/20" />
              </div>
              <div className="space-y-1">
                <p className="text-lg font-medium text-white/60">No members added yet</p>
                <p className="text-sm text-white/30">Start by adding members to calculate expenses.</p>
              </div>
              <button 
                onClick={addMember}
                className="mt-4 flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 rounded-xl transition-all font-bold shadow-lg shadow-blue-900/20"
              >
                <Plus className="w-5 h-5" />
                Add First Member
              </button>
            </div>
          </div>
        )}

        {/* Info Section */}
        <div className="bg-blue-500/5 border border-blue-500/10 rounded-2xl p-6 flex gap-4 items-start">
          <div className="p-2 bg-blue-500/10 rounded-lg">
            <Info className="w-5 h-5 text-blue-400" />
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-blue-400">Calculation Logic</h4>
            <ul className="text-sm text-white/50 space-y-1 list-disc list-inside">
              <li><span className="text-white/70">Rent:</span> Total Room Rent divided equally among members with "Include Rent" selected.</li>
              <li><span className="text-white/70">Mess:</span> (Days Stayed) × (Mess Rate Per Day).</li>
              <li><span className="text-white/70">Net Payable:</span> Rent Share + Mess Amount - Total Purchases.</li>
              <li><span className="text-emerald-400 font-bold">Green Result:</span> Member spent more than they owe (Refundable).</li>
              <li><span className="text-blue-400 font-bold">Blue Result:</span> Member owes money (To Pay).</li>
            </ul>
          </div>
        </div>
      </main>

      {/* Calculator Modal */}
      <AnimatePresence>
        {activeCalculator && (
          <Calculator 
            memberName={activeCalculator.memberName}
            onClose={() => setActiveCalculator(null)}
            onAddPurchase={(amount, description) => addPurchase(activeCalculator.memberId, amount, description)}
          />
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-6 py-12 border-t border-white/5 text-center">
        <p className="text-xs text-white/20 font-mono uppercase tracking-[0.2em]">
          Mess & Room Expense Manager &copy; {new Date().getFullYear()}
        </p>
      </footer>
    </div>
  );
}
