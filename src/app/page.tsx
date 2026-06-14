'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldCheck, UserCheck, Key, LogIn, Sun, Moon, AlertCircle, FileText, Sparkles } from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
import { supabase } from '@/lib/supabaseClient';

export default function Home() {
  const { theme, fontScale, toggleTheme, setFontScale } = useTheme();
  const router = useRouter();

  // Navigation and Auth Tab State
  const [activeTab, setActiveTab] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Check if user is already logged in
  useEffect(() => {
    // Check if real supabase is configured and has a session
    if (supabase) {
      supabase.auth.getSession().then((res: any) => {
        if (res.data?.session) {
          router.push('/dashboard');
        }
      });
    } else {
      // Check if demo user is stored
      const demoUser = localStorage.getItem('docvault-demo-user');
      if (demoUser) {
        router.push('/dashboard');
      }
    }
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    // Fallback: If Supabase is not configured, run Demo automatically
    if (!supabase) {
      setTimeout(() => {
        localStorage.setItem(
          'docvault-demo-user',
          JSON.stringify({
            id: 'demo-user-123',
            email: email.trim().toLowerCase(),
            role: email.toLowerCase().startsWith('admin') ? 'admin' : 'member',
            family_id: inviteCode || 'demo-family-456',
            family_name: 'Demo Family Workspace',
          })
        );
        router.push('/dashboard');
      }, 800);
      return;
    }

    try {
      if (activeTab === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        localStorage.removeItem('docvault-demo-user');
        router.push('/dashboard');
      } else {
        const { error, data } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              family_id: inviteCode.trim() || undefined,
            },
          },
        });
        if (error) throw error;
        
        if (data.session) {
          localStorage.removeItem('docvault-demo-user');
          router.push('/dashboard');
        } else {
          setSuccessMsg('Registration successful! Please check your email for confirmation (if enabled) or log in.');
          setActiveTab('login');
          setPassword('');
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async (role: 'admin' | 'member') => {
    setLoading(true);
    setErrorMsg(null);
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.error('Error signing out of Supabase before demo:', err);
      }
    }
    setTimeout(() => {
      localStorage.setItem(
        'docvault-demo-user',
        JSON.stringify({
          id: role === 'admin' ? 'demo-admin-id' : 'demo-member-id',
          email: role === 'admin' ? 'admin@vaultfamily.io' : 'member@vaultfamily.io',
          role: role,
          family_id: 'demo-family-789',
          family_name: 'Simulated Family Workspace',
        })
      );
      router.push('/dashboard');
    }, 600);
  };

  return (
    <div className="relative flex flex-col flex-1 items-center justify-center bg-background px-4 py-12 overflow-hidden min-h-screen">
      {/* Background glowing decorations */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] rounded-full bg-primary/10 blur-[90px] pointer-events-none animate-pulse-glow"></div>
      <div className="absolute top-1/4 left-1/3 w-[300px] h-[300px] rounded-full bg-accent/5 blur-[100px] pointer-events-none"></div>

      {/* Header Controls */}
      <header className="absolute top-6 right-6 z-20 flex items-center gap-3">
        <select
          value={fontScale}
          onChange={(e) => setFontScale(e.target.value as any)}
          className="py-1.5 px-2.5 rounded-lg bg-slate-900/60 light-theme:bg-slate-100 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-350 light-theme:text-slate-700 cursor-pointer shadow-sm focus:outline-none focus:ring-1 focus:ring-primary/50"
          title="Adjust Font Size"
          id="select-font-scale-home"
        >
          <option value="small" className="bg-slate-950 text-slate-200">A- (Small)</option>
          <option value="medium" className="bg-slate-950 text-slate-200">A (Medium)</option>
          <option value="large" className="bg-slate-950 text-slate-200">A+ (Large)</option>
        </select>

        <button
          onClick={toggleTheme}
          className="p-2 rounded-lg bg-slate-900/60 border border-slate-800 text-slate-200 hover:text-slate-100 hover:bg-slate-800 transition-all cursor-pointer shadow-md focus:outline-none focus:ring-2 focus:ring-primary/50"
          title="Toggle Day/Night Mode"
        >
          <Sun className="w-5 h-5 block light-theme:hidden text-amber-400" />
          <Moon className="w-5 h-5 hidden light-theme:block text-slate-800" />
        </button>
      </header>

      {/* Main Auth Form Container */}
      <div className="glass-panel max-w-md w-full p-8 shadow-2xl relative z-10 space-y-6 animate-slide-up">
        {/* Brand Identity */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center border border-primary/20 mx-auto">
            <FileText className="w-6 h-6 text-primary" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            DocVault
          </h1>
          <p className="text-xs text-slate-400 light-theme:text-slate-600">
            Secure, personal and family-shared document management system.
          </p>
        </div>

        {/* Tab Selection */}
        <div className="flex bg-slate-950/60 light-theme:bg-slate-200/50 p-1.5 rounded-lg border border-slate-900 light-theme:border-slate-300">
          <button
            onClick={() => {
              setActiveTab('login');
              setErrorMsg(null);
            }}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
              activeTab === 'login'
                ? 'bg-primary text-slate-950 shadow-md font-bold'
                : 'text-slate-400 hover:text-slate-200 light-theme:text-slate-600'
            }`}
          >
            Log In
          </button>
          <button
            onClick={() => {
              setActiveTab('signup');
              setErrorMsg(null);
            }}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
              activeTab === 'signup'
                ? 'bg-primary text-slate-950 shadow-md font-bold'
                : 'text-slate-400 hover:text-slate-200 light-theme:text-slate-600'
            }`}
          >
            Sign Up
          </button>
        </div>

        {/* Form Inputs */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-350 light-theme:text-slate-500">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg glass-input text-sm"
              placeholder="name@example.com"
              id="input-email"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-semibold text-slate-350 light-theme:text-slate-500">Password</label>
            <div className="relative">
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg glass-input text-sm pr-10"
                placeholder="••••••••"
                id="input-password"
              />
              <Key className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          {activeTab === 'signup' && (
            <div className="space-y-1">
              <div className="flex justify-between items-center">
                <label className="block text-xs font-semibold text-slate-350 light-theme:text-slate-500">
                  Family Invite Code
                </label>
                <span className="text-[10px] text-slate-500 font-medium">(Optional)</span>
              </div>
              <input
                type="text"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg glass-input text-sm font-mono"
                placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
                id="input-invite-code"
              />
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 text-xs text-red-400 light-theme:text-red-600 bg-red-950/30 light-theme:bg-red-50/80 border border-red-900/40 light-theme:border-red-200 rounded-lg p-3">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 text-xs text-emerald-400 light-theme:text-emerald-700 bg-emerald-950/30 light-theme:bg-emerald-50 border border-emerald-900/40 light-theme:border-emerald-250 rounded-lg p-3">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-primary text-slate-950 hover:opacity-90 font-bold text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
          >
            {loading ? (
              <span className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></span>
            ) : activeTab === 'login' ? (
              <>
                <LogIn className="w-4 h-4" />
                Sign In
              </>
            ) : (
              'Create Account'
            )}
          </button>
        </form>

        <div className="relative flex py-1 items-center">
          <div className="flex-grow border-t border-slate-800 light-theme:border-slate-300"></div>
          <span className="flex-shrink mx-4 text-slate-500 text-[10px] uppercase font-bold tracking-wider">
            Quick Demo Sandbox
          </span>
          <div className="flex-grow border-t border-slate-800 light-theme:border-slate-300"></div>
        </div>

        {/* Demo profiles selection */}
        <div className="space-y-2.5">
          <p className="text-[11px] text-slate-400 light-theme:text-slate-600 text-center leading-relaxed">
            Click a profile below to launch DocVault in a fully functional client-side mock sandbox (no setup needed).
          </p>
          <div className="grid grid-cols-2 gap-3">
            {/* Demo Admin */}
            <button
              onClick={() => handleQuickDemo('admin')}
              disabled={loading}
              className="p-3.5 rounded-xl border border-slate-900 light-theme:border-slate-300 bg-slate-950/50 light-theme:bg-white hover:border-primary/50 light-theme:hover:border-primary/50 flex flex-col items-center gap-1.5 transition-all text-center group cursor-pointer"
            >
              <ShieldCheck className="w-5 h-5 text-primary group-hover:scale-110 transition-transform" />
              <span className="text-[11px] font-bold text-slate-200 light-theme:text-slate-800">Admin Member</span>
              <span className="text-[9px] text-slate-500">Manage family role & uploads</span>
            </button>

            {/* Demo Member */}
            <button
              onClick={() => handleQuickDemo('member')}
              disabled={loading}
              className="p-3.5 rounded-xl border border-slate-900 light-theme:border-slate-300 bg-slate-950/50 light-theme:bg-white hover:border-accent/50 light-theme:hover:border-accent/50 flex flex-col items-center gap-1.5 transition-all text-center group cursor-pointer"
            >
              <UserCheck className="w-5 h-5 text-accent group-hover:scale-110 transition-transform" />
              <span className="text-[11px] font-bold text-slate-200 light-theme:text-slate-800">Regular Member</span>
              <span className="text-[9px] text-slate-500">View own / shared documents</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
