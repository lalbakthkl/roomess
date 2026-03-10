import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Calculator as CalcIcon, History, Plus, Trash2, Check, X, Delete } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface CalculatorProps {
  onAddPurchase: (amount: number, description: string) => void;
  onClose: () => void;
  memberName: string;
}

export default function Calculator({ onAddPurchase, onClose, memberName }: CalculatorProps) {
  const [display, setDisplay] = useState('0');
  const [history, setHistory] = useState<string[]>([]);
  const [description, setDescription] = useState('');
  const displayRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const liveResult = useMemo(() => {
    if (display === 'Error' || display === '0') return null;
    // Only show live result if there's an operator or space
    if (!display.includes(' ') && !display.match(/[+\-×÷]/)) return null;
    
    try {
      const sanitized = display.replace(/×/g, '*').replace(/÷/g, '/');
      // If it ends with an operator, evaluate the part before it for a smoother preview
      let toEval = sanitized.trim();
      if (['+', '-', '*', '/'].includes(toEval.slice(-1))) {
        toEval = toEval.slice(0, -1).trim();
      }
      
      if (!toEval) return null;
      
      // eslint-disable-next-line no-eval
      const result = eval(toEval);
      if (result === undefined || result === null || isNaN(result) || !isFinite(result)) return null;
      return Number(result).toFixed(2).replace(/\.00$/, '');
    } catch {
      return null;
    }
  }, [display]);

  // Auto-scroll to end of expression when it changes
  useEffect(() => {
    if (displayRef.current) {
      displayRef.current.scrollLeft = displayRef.current.scrollWidth;
    }
    if (resultRef.current) {
      resultRef.current.scrollLeft = resultRef.current.scrollWidth;
    }
  }, [display, liveResult]);

  const handleDigit = (digit: string) => {
    if (display === 'Error') {
      setDisplay(digit === '.' ? '0.' : digit);
      return;
    }
    
    setDisplay((prev) => {
      if (digit === '.') {
        // Find the last number in the expression
        const parts = prev.split(' ');
        const lastPart = parts[parts.length - 1];
        if (lastPart.includes('.')) return prev;
        return prev + '.';
      }
      return prev === '0' ? digit : prev + digit;
    });
  };

  const handleBackspace = () => {
    setDisplay((prev) => {
      if (prev === 'Error' || prev.length <= 1) return '0';
      // If ends with space (operator), remove 3 chars
      if (prev.endsWith(' ')) return prev.slice(0, -3);
      return prev.slice(0, -1);
    });
  };

  const handleOperator = (op: string) => {
    setDisplay((prev) => {
      if (prev === 'Error') return '0';
      
      const trimmed = prev.trim();
      // If last char is an operator, replace it
      if (['+', '-', '×', '÷'].includes(trimmed.slice(-1))) {
        // If it's a multi-char operator like " + ", we need to handle the spaces
        const parts = prev.split(' ');
        if (parts.length > 1 && parts[parts.length - 2] === '') {
           // This shouldn't happen with current logic but being safe
        }
        return prev.replace(/ [+\-×÷] $/, ` ${op} `);
      }
      
      // If it ends with a decimal, remove it first
      const cleanPrev = prev.endsWith('.') ? prev.slice(0, -1) : prev;
      return cleanPrev + ' ' + op + ' ';
    });
  };

  const calculate = () => {
    try {
      const sanitized = display.replace(/×/g, '*').replace(/÷/g, '/').trim();
      // If it ends with an operator, ignore it for calculation
      let toEval = sanitized;
      if (['+', '-', '*', '/'].includes(sanitized.slice(-1))) {
        toEval = sanitized.slice(0, -1).trim();
      }
      
      if (!toEval) return;

      // eslint-disable-next-line no-eval
      const result = eval(toEval);
      const formattedResult = Number(result).toFixed(2).replace(/\.00$/, '');
      setHistory((prev) => [`${display.trim()} = ${formattedResult}`, ...prev].slice(0, 10));
      setDisplay(formattedResult);
    } catch (e) {
      setDisplay('Error');
      setTimeout(() => setDisplay('0'), 1000);
    }
  };

  const clear = () => {
    setDisplay('0');
  };

  const handleAdd = () => {
    let amount = 0;
    try {
      const sanitized = display.replace(/×/g, '*').replace(/÷/g, '/').trim();
      let toEval = sanitized;
      if (['+', '-', '*', '/'].includes(sanitized.slice(-1))) {
        toEval = sanitized.slice(0, -1).trim();
      }
      
      // eslint-disable-next-line no-eval
      const result = eval(toEval || '0');
      amount = parseFloat(result);
    } catch {
      amount = parseFloat(display);
    }

    if (!isNaN(amount) && amount > 0) {
      onAddPurchase(amount, description || 'Purchase');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[#151619] border border-white/10 rounded-2xl w-full max-w-md overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200">
        <div className="p-4 border-b border-white/5 flex items-center justify-between bg-white/5">
          <div className="flex items-center gap-2">
            <CalcIcon className="w-5 h-5 text-blue-400" />
            <h3 className="font-medium text-white">Calculator for {memberName}</h3>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-lg transition-colors">
            <X className="w-5 h-5 text-white/50" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Display */}
          <div className="bg-black/40 p-4 rounded-xl border border-white/5 text-right min-h-[100px] flex flex-col justify-end">
            <div 
              ref={displayRef}
              className="text-white/40 text-sm font-mono h-6 overflow-x-auto whitespace-nowrap mb-1 custom-scrollbar scroll-smooth"
            >
              {display.includes(' ') || display.match(/[+\-×÷]/) ? display : (history[0] || ' ')}
            </div>
            <div className="flex items-baseline justify-end gap-2 overflow-x-auto custom-scrollbar-hide" ref={resultRef}>
              {liveResult && (
                <span className="text-blue-400/50 text-xl font-mono flex-shrink-0">=</span>
              )}
              <div className={cn(
                "font-mono text-white whitespace-nowrap transition-all duration-200",
                liveResult ? "text-4xl font-bold" : "text-3xl"
              )}>
                {liveResult || display}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', '0', '.', '=', '+'].map((btn) => (
              <button
                key={btn}
                onClick={() => {
                  if (btn === '=') calculate();
                  else if (['+', '-', '×', '÷'].includes(btn)) handleOperator(btn);
                  else handleDigit(btn);
                }}
                className={cn(
                  "h-14 rounded-xl text-lg font-medium transition-all active:scale-95",
                  btn === '=' ? "bg-blue-600 hover:bg-blue-500 text-white" :
                  ['+', '-', '×', '÷'].includes(btn) ? "bg-white/10 hover:bg-white/20 text-blue-400" :
                  "bg-white/5 hover:bg-white/10 text-white"
                )}
              >
                {btn}
              </button>
            ))}
            <button
              onClick={clear}
              className="col-span-2 h-14 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 font-medium transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              Clear
            </button>
            <button
              onClick={handleBackspace}
              className="col-span-2 h-14 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <Delete className="w-5 h-5" />
              Backspace
            </button>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-mono uppercase tracking-wider text-white/40">Description (Optional)</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Rice, Milk, Gas..."
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all"
            />
          </div>

          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 h-12 rounded-xl bg-white/5 hover:bg-white/10 text-white font-medium transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleAdd}
              className="flex-1 h-12 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold shadow-lg shadow-blue-900/20 flex items-center justify-center gap-2 transition-all active:scale-95"
            >
              <Plus className="w-5 h-5" />
              Add to Member
            </button>
          </div>
        </div>

        {history.length > 0 && (
          <div className="p-4 bg-white/5 border-t border-white/5">
            <div className="flex items-center gap-2 mb-3 text-white/40">
              <History className="w-4 h-4" />
              <span className="text-xs font-mono uppercase tracking-wider">History</span>
            </div>
            <div className="space-y-1 max-h-32 overflow-y-auto pr-2 custom-scrollbar">
              {history.map((h, i) => (
                <div key={i} className="text-xs font-mono text-white/60 flex justify-between py-1 border-b border-white/5 last:border-0">
                  <span>{h.split('=')[0]}</span>
                  <span className="text-blue-400">= {h.split('=')[1]}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
