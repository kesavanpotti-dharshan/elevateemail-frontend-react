/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback, useEffect } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { motion, AnimatePresence } from "motion/react";
import { 
  Send, 
  Copy, 
  Check, 
  RefreshCw, 
  Sparkles, 
  Mail, 
  ChevronDown,
  Type as TypeIcon,
  Undo,
  Redo,
  Layout,
  Hash,
  FileText,
  Zap,
  History,
  ArrowUpRight
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const TONES = [
  { id: 'professional', label: 'Professional', icon: '💼' },
  { id: 'casual', label: 'Casual', icon: '☕' },
  { id: 'friendly', label: 'Friendly', icon: '👋' },
  { id: 'formal', label: 'Formal', icon: '👔' },
  { id: 'persuasive', label: 'Persuasive', icon: '🎯' },
  { id: 'urgent', label: 'Urgent', icon: '🚨' },
];

const LENGTHS = [
  { id: 'short', label: 'Short', description: 'Concise & direct' },
  { id: 'medium', label: 'Medium', description: 'Balanced detail' },
  { id: 'long', label: 'Long', description: 'Comprehensive' },
];

const LENGTH_TARGETS: Record<string, { min: number; max: number; ideal: number }> = {
  short: { min: 5, max: 60, ideal: 30 },
  medium: { min: 60, max: 180, ideal: 120 },
  long: { min: 180, max: 600, ideal: 350 }
};

export default function App() {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>(['']);
  const [historyIndex, setHistoryIndex] = useState(0);
  
  const [tone, setTone] = useState('professional');
  const [length, setLength] = useState('medium');
  const [result, setResult] = useState('');
  const [subject, setSubject] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('Analyzing draft...');
  const [copied, setCopied] = useState(false);
  const [subjectCopied, setSubjectCopied] = useState(false);
  const [usage, setUsage] = useState<{ tokens: number; words: number; chars: number } | null>(null);
  const [selectionHistory, setSelectionHistory] = useState<{ tone: string; length: string }[]>([]);

  const loadingMessages = [
    'Analyzing draft...',
    'Applying ' + tone + ' tone...',
    'Optimizing for ' + length + ' length...',
    'Generating subject line...',
    'Finalizing refinements...'
  ];

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isLoading) {
      let i = 0;
      interval = setInterval(() => {
        i = (i + 1) % loadingMessages.length;
        setLoadingMessage(loadingMessages[i]);
      }, 1500);
    }
    return () => clearInterval(interval);
  }, [isLoading, tone, length]);

  // Undo/Redo Logic
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    setInput(newValue);
    
    // Only add to history if it's a significant change or after a short delay
    // For simplicity here, we'll just add every change but you might want to debounce this
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push(newValue);
    
    // Limit history size
    if (newHistory.length > 50) newHistory.shift();
    
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  };

  const undo = () => {
    if (historyIndex > 0) {
      const prevIndex = historyIndex - 1;
      setHistoryIndex(prevIndex);
      setInput(history[prevIndex]);
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      const nextIndex = historyIndex + 1;
      setHistoryIndex(nextIndex);
      setInput(history[nextIndex]);
    }
  };

  const handleRefine = async () => {
    if (!input.trim()) return;

    setIsLoading(true);
    
    // Add to selection history if not already present as the last item
    setSelectionHistory(prev => {
      const last = prev[prev.length - 1];
      if (last && last.tone === tone && last.length === length) return prev;
      const next = [...prev, { tone, length }];
      return next.slice(-5); // Keep last 5 unique selections
    });

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
      const model = "gemini-3-flash-preview";
      
      const response = await ai.models.generateContent({
        model,
        contents: `Refine this email. Tone: ${tone}, Length: ${length}. Content: ${input}`,
        config: {
          systemInstruction: "You are an expert email assistant. Refine the user's email draft, maintain original meaning and context, improve clarity and grammarand also provide a compelling subject line. Return the result in JSON format.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subject: { type: Type.STRING, description: "A suitable subject line for the email" },
              body: { type: Type.STRING, description: "The refined email body" }
            },
            required: ["subject", "body"]
          }
        }
      });

      const data = JSON.parse(response.text || '{}');
      const refinedBody = data.body || 'Failed to generate content.';
      
      setSubject(data.subject || '');
      setResult(refinedBody);

      // Calculate metrics
      const words = refinedBody.trim().split(/\s+/).filter(Boolean).length;
      const chars = refinedBody.length;
      const tokens = response.usageMetadata?.candidatesTokenCount || 0;
      
      setUsage({ tokens, words, chars });
    } catch (error) {
      console.error('Error refining email:', error);
      setResult('An error occurred while refining your email. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (text: string, type: 'body' | 'subject') => {
    navigator.clipboard.writeText(text);
    if (type === 'body') {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else {
      setSubjectCopied(true);
      setTimeout(() => setSubjectCopied(false), 2000);
    }
  };

  const handleReset = () => {
    setInput('');
    setHistory(['']);
    setHistoryIndex(0);
    setResult('');
    setSubject('');
    setUsage(null);
    setTone('professional');
    setLength('medium');
  };

  return (
    <div className="min-h-screen bg-zinc-50 flex flex-col">
      {/* Header */}
      <header className="border-b border-zinc-200/50 bg-white/60 backdrop-blur-xl sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative group">
              <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-violet-700 rounded-xl flex items-center justify-center shadow-indigo-glow group-hover:scale-105 transition-transform duration-300">
                <Mail className="w-5 h-5 text-white" />
                <motion.div 
                  animate={{ 
                    y: [0, -2, 0],
                    opacity: [0.7, 1, 0.7]
                  }}
                  transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
                  className="absolute -top-1 -right-1 bg-white rounded-full p-0.5 shadow-sm"
                >
                  <Sparkles className="w-3 h-3 text-indigo-600" />
                </motion.div>
              </div>
            </div>
            <div className="flex flex-col -space-y-1">
              <h1 className="text-xl font-extrabold tracking-tight text-zinc-900">Elevate<span className="text-indigo-600">Email</span></h1>
              <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-[0.2em] opacity-80">Refine & Polish</span>
            </div>
          </div>
          <div className="flex items-center gap-4 text-sm text-zinc-500">
            <span className="hidden sm:inline">Your AI-Powered Email Assistant</span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full px-4 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Input Section */}
          <div className="lg:col-span-7 space-y-6">
            <div className="glass-card overflow-hidden">
              <div className="p-4 border-b border-zinc-100/50 bg-zinc-50/30 flex items-center justify-between">
                <div className="flex items-center gap-2 text-zinc-700 font-medium">
                  <Mail className="w-4 h-4" />
                  <span>Original Draft</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex items-center bg-zinc-200/50 rounded-lg p-0.5 mr-2">
                    <button 
                      onClick={undo}
                      disabled={historyIndex === 0}
                      className="p-1.5 hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent rounded-md transition-all text-zinc-600"
                      title="Undo"
                    >
                      <Undo className="w-3.5 h-3.5" />
                    </button>
                    <button 
                      onClick={redo}
                      disabled={historyIndex === history.length - 1}
                      className="p-1.5 hover:bg-white disabled:opacity-30 disabled:hover:bg-transparent rounded-md transition-all text-zinc-600"
                      title="Redo"
                    >
                      <Redo className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <button 
                    onClick={handleReset}
                    className="text-xs text-zinc-400 hover:text-zinc-600 transition-colors flex items-center gap-1"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Clear
                  </button>
                </div>
              </div>
              <div className="relative input-inset rounded-b-2xl">
                <textarea
                  value={input}
                  onChange={handleInputChange}
                  placeholder="Paste your email draft here..."
                  className="w-full h-64 p-6 bg-transparent focus:outline-none resize-none text-zinc-800 leading-relaxed placeholder:text-zinc-300"
                />
                <div className="absolute bottom-3 right-4 text-[10px] font-medium text-zinc-400 bg-white/80 px-2 py-1 rounded-md backdrop-blur-sm flex items-center gap-3">
                  <span title="Characters">{input.length} <span className="text-[8px] opacity-60">chars</span></span>
                  <span className="w-px h-2 bg-zinc-200" />
                  <span title="Words">{input.trim().split(/\s+/).filter(Boolean).length} <span className="text-[8px] opacity-60">words</span></span>
                  <span className="w-px h-2 bg-zinc-200" />
                  <span title="Estimated Tokens">~{Math.ceil(input.length / 4)} <span className="text-[8px] opacity-60">tokens</span></span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Tone Selector */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500 ml-1">
                    Tone
                  </label>
                  {selectionHistory.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <History className="w-3 h-3 text-zinc-400" />
                      <div className="flex gap-1">
                        {selectionHistory.map((item, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              setTone(item.tone);
                              setLength(item.length);
                            }}
                            className="text-[10px] bg-zinc-100 hover:bg-zinc-200 text-zinc-600 px-1.5 py-0.5 rounded transition-colors"
                            title={`Re-apply: ${item.tone} + ${item.length}`}
                          >
                            {idx + 1}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="relative group">
                  <select
                    value={tone}
                    onChange={(e) => setTone(e.target.value)}
                    className="w-full appearance-none bg-zinc-50/50 border border-zinc-200/60 rounded-xl px-4 py-3 pr-10 focus:ring-2 focus:ring-indigo-500/10 focus:border-indigo-500/50 outline-none transition-all text-zinc-700 cursor-pointer shadow-inner-soft hover:bg-white"
                  >
                    {TONES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.icon} {t.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
                </div>
              </div>

              {/* Length Selector */}
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-zinc-500 ml-1">
                  Length
                </label>
                <div className="flex bg-zinc-50/50 border border-zinc-200/60 rounded-xl p-1 shadow-inner-soft">
                  {LENGTHS.map((l) => (
                    <button
                      key={l.id}
                      onClick={() => setLength(l.id)}
                      className={cn(
                        "flex-1 py-2 text-sm font-medium rounded-lg transition-all",
                        length === l.id 
                          ? "bg-white text-indigo-600 shadow-sophisticated border border-zinc-200/20" 
                          : "text-zinc-500 hover:text-zinc-700 hover:bg-white/50"
                      )}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={handleRefine}
              disabled={isLoading || !input.trim()}
              className={cn(
                "w-full py-4 rounded-xl font-bold text-white transition-all flex items-center justify-center gap-2",
                isLoading || !input.trim()
                  ? "bg-zinc-300 cursor-not-allowed"
                  : "bg-indigo-600 hover:bg-indigo-700 shadow-indigo-glow active:scale-[0.99]"
              )}
            >
              {isLoading ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  Refining...
                </>
              ) : (
                <>
                  <Send className="w-5 h-5" />
                  Refine Email
                </>
              )}
            </button>
          </div>

          {/* Result Section */}
          <div className="lg:col-span-5">
            <div className="sticky top-24">
              <div className={cn(
                "glass-card min-h-[400px] flex flex-col transition-all duration-700",
                result ? "ring-1 ring-indigo-500/10" : ""
              )}>
                <div className="p-4 border-b border-zinc-100/50 bg-zinc-50/30 flex items-center justify-between relative overflow-hidden">
                  {isLoading && (
                    <motion.div 
                      initial={{ x: '-100%' }}
                      animate={{ x: '100%' }}
                      transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
                      className="absolute bottom-0 left-0 h-0.5 w-full bg-indigo-500"
                    />
                  )}
                  <div className="flex items-center gap-2 text-zinc-700 font-medium">
                    <Sparkles className={cn("w-4 h-4 text-indigo-500", isLoading && "animate-pulse")} />
                    <span>Refined Version</span>
                  </div>
                  {result && (
                    <button
                      onClick={() => handleCopy(result, 'body')}
                      className="p-2 hover:bg-zinc-200 rounded-lg transition-colors text-zinc-500 relative"
                      title="Copy body to clipboard"
                    >
                      {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                      <AnimatePresence>
                        {copied && (
                          <motion.span
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: -20 }}
                            exit={{ opacity: 0 }}
                            className="absolute left-1/2 -translate-x-1/2 text-[10px] font-bold text-emerald-600 whitespace-nowrap"
                          >
                            Copied!
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </button>
                  )}
                </div>
                
                <div className="flex-1 p-6 overflow-y-auto space-y-6">
                  {!result && !isLoading && (
                    <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-40 py-12">
                      <div className="w-16 h-16 bg-zinc-100 rounded-full flex items-center justify-center">
                        <TypeIcon className="w-8 h-8 text-zinc-400" />
                      </div>
                      <p className="text-zinc-500 text-sm max-w-[200px]">
                        Your refined email will appear here after you click refine.
                      </p>
                    </div>
                  )}

                  {isLoading && (
                    <div className="h-full flex flex-col items-center justify-center text-center space-y-6 py-12">
                      <div className="relative">
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
                          className="w-20 h-20 border-4 border-indigo-100 border-t-indigo-600 rounded-full"
                        />
                        <motion.div
                          animate={{ scale: [1, 1.2, 1] }}
                          transition={{ repeat: Infinity, duration: 2 }}
                          className="absolute inset-0 flex items-center justify-center"
                        >
                          <Sparkles className="w-8 h-8 text-indigo-600" />
                        </motion.div>
                      </div>
                      <div className="space-y-2">
                        <motion.p 
                          key={loadingMessage}
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="text-indigo-600 font-semibold text-lg"
                        >
                          {loadingMessage}
                        </motion.p>
                        <p className="text-zinc-400 text-sm">Elevating your email with AI...</p>
                      </div>
                      
                      <div className="w-48 h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: '100%' }}
                          transition={{ duration: 8, ease: "easeOut" }}
                          className="h-full bg-indigo-600"
                        />
                      </div>
                    </div>
                  )}

                  {result && !isLoading && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-6"
                    >
                      {/* Subject Line Field */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 flex items-center gap-1.5">
                            <Layout className="w-3 h-3" />
                            Subject Line
                          </label>
                          <button
                            onClick={() => handleCopy(subject, 'subject')}
                            className="text-[10px] font-medium text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                          >
                            {subjectCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            {subjectCopied ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <div className="bg-zinc-50/50 border border-zinc-200/60 rounded-xl px-4 py-3 text-sm font-medium text-zinc-900 shadow-inner-soft">
                          {subject}
                        </div>
                      </div>

                      {/* Body Field */}
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 flex items-center gap-1.5">
                          <TypeIcon className="w-3 h-3" />
                          Email Body
                        </label>
                        <div className="prose prose-zinc prose-sm max-w-none text-zinc-800 leading-relaxed whitespace-pre-wrap">
                          {result}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </div>

                {result && (
                  <div className="p-4 border-t border-zinc-100/50 bg-zinc-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="flex -space-x-1">
                        <div className="w-6 h-6 rounded-full bg-white border border-zinc-100 shadow-sophisticated flex items-center justify-center text-[10px] font-bold text-indigo-600" title={`Tone: ${tone}`}>
                          {tone.charAt(0).toUpperCase()}
                        </div>
                        <div className="w-6 h-6 rounded-full bg-white border border-zinc-100 shadow-sophisticated flex items-center justify-center text-[10px] font-bold text-zinc-600" title={`Length: ${length}`}>
                          {length.charAt(0).toUpperCase()}
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                        {tone} • {length}
                      </span>
                    </div>

                    {usage && (
                      <div className="flex flex-col gap-3 w-full sm:w-auto">
                        <div className="flex items-center gap-4">
                          <div className="flex items-center gap-1.5" title="Token count">
                            <Zap className="w-3 h-3 text-amber-500" />
                            <span className="text-[10px] font-bold text-zinc-500">{usage.tokens} <span className="font-medium text-zinc-400">tokens</span></span>
                          </div>
                          <div className="flex items-center gap-1.5" title="Word count">
                            <FileText className="w-3 h-3 text-zinc-400" />
                            <span className="text-[10px] font-bold text-zinc-500">{usage.words} <span className="font-medium text-zinc-400">words</span></span>
                          </div>
                          <div className="flex items-center gap-1.5" title="Character count">
                            <Hash className="w-3 h-3 text-zinc-400" />
                            <span className="text-[10px] font-bold text-zinc-500">{usage.chars} <span className="font-medium text-zinc-400">chars</span></span>
                          </div>
                        </div>

                        {/* Length Visual Feedback */}
                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center text-[9px] font-bold uppercase tracking-tighter text-zinc-400">
                            <span>Length Accuracy</span>
                            <span className={cn(
                              usage.words >= LENGTH_TARGETS[length].min && usage.words <= LENGTH_TARGETS[length].max
                                ? "text-emerald-500"
                                : "text-amber-500"
                            )}>
                              {usage.words < LENGTH_TARGETS[length].min ? "Too Short" : 
                               usage.words > LENGTH_TARGETS[length].max ? "Too Long" : "On Target"}
                            </span>
                          </div>
                          <div className="h-1 w-full bg-zinc-200 rounded-full relative overflow-hidden">
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ 
                                width: `${Math.min(100, (usage.words / LENGTH_TARGETS[length].max) * 100)}%` 
                              }}
                              className={cn(
                                "h-full transition-colors duration-500",
                                usage.words >= LENGTH_TARGETS[length].min && usage.words <= LENGTH_TARGETS[length].max
                                  ? "bg-emerald-500"
                                  : "bg-amber-500"
                              )}
                            />
                            {/* Ideal Marker */}
                            <div 
                              className="absolute top-0 w-0.5 h-full bg-white/50" 
                              style={{ left: `${(LENGTH_TARGETS[length].ideal / LENGTH_TARGETS[length].max) * 100}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-8 border-t border-zinc-200 mt-auto">
        <div className="max-w-5xl mx-auto px-4 text-center">
          <p className="text-xs text-zinc-400">
            &copy; {new Date().getFullYear()} ElevateEmail. Built for clarity and impact.
          </p>
        </div>
      </footer>
    </div>
  );
}
