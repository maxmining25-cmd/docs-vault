'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  ArrowLeft, Users, ShieldAlert, Key, Copy, Check, Trash2, 
  UserPlus, Award, UserCheck, Shield, Sun, Moon, MessageSquare, Save
} from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
import { supabase } from '@/lib/supabaseClient';
import { mockDb, MemberRecord } from '@/lib/mockDb';

// Extend MemberRecord interface locally to support telegram_chat_id
interface AdminMemberRecord extends MemberRecord {
  telegram_chat_id?: string | null;
}

export default function AdminConsole() {
  const { theme, fontScale, toggleTheme, setFontScale } = useTheme();
  const router = useRouter();

  // Auth state
  const [currentUser, setCurrentUser] = useState<{ id: string; email: string; role: string; family_id: string; telegram_chat_id?: string | null } | null>(null);
  const [isMock, setIsMock] = useState(false);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [updatingMemberId, setUpdatingMemberId] = useState<string | null>(null);

  // Data states
  const [members, setMembers] = useState<AdminMemberRecord[]>([]);
  const [inviteCopied, setInviteCopied] = useState(false);
  
  // My Telegram ID state
  const [telegramChatId, setTelegramChatId] = useState('');
  const [savingTelegram, setSavingTelegram] = useState(false);

  // Check auth and permissions
  useEffect(() => {
    const checkAdminAuth = async () => {
      setLoading(true);
      
      // 1. Check Mock Mode
      const storedDemo = localStorage.getItem('docvault-demo-user');
      if (storedDemo) {
        const parsed = JSON.parse(storedDemo);
        if (parsed.role !== 'admin') {
          setAccessDenied(true);
        } else {
          setCurrentUser(parsed);
          setTelegramChatId(parsed.telegram_chat_id || '');
          setIsMock(true);
          
          // Seed initial mock DB members if they don't have chat IDs yet (optional, mockDb getMembers retrieves them)
          const mockMembers = mockDb.getMembers() as AdminMemberRecord[];
          setMembers(mockMembers.filter(m => m.family_id === parsed.family_id));
        }
        setLoading(false);
        return;
      }

      // 2. Check Supabase Mode
      if (supabase) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session && session.user) {
          const { data: profile } = await supabase
            .from('users')
            .select('id, email, role, family_id, telegram_chat_id')
            .eq('id', session.user.id)
            .single();

          if (profile && profile.role === 'admin') {
            setCurrentUser(profile);
            setTelegramChatId(profile.telegram_chat_id || '');
            setIsMock(false);
            loadRealMembers(profile.family_id);
          } else {
            setAccessDenied(true);
          }
        } else {
          router.push('/');
        }
      } else {
        router.push('/');
      }
      setLoading(false);
    };

    checkAdminAuth();
  }, [router]);

  const loadRealMembers = async (familyId: string) => {
    if (!supabase) return;
    const { data: list } = await supabase
      .from('users')
      .select('id, email, role, family_id, created_at, telegram_chat_id')
      .eq('family_id', familyId);
    if (list) {
      // Map to MemberRecord model format
      const formatted: AdminMemberRecord[] = list.map((u: any) => ({
        id: u.id,
        email: u.email,
        role: u.role,
        family_id: u.family_id,
        created_at: u.created_at,
        telegram_chat_id: u.telegram_chat_id,
      }));
      setMembers(formatted);
    }
  };

  const refreshMembers = () => {
    if (!currentUser) return;
    if (isMock) {
      const mockMembers = mockDb.getMembers() as AdminMemberRecord[];
      setMembers(mockMembers.filter(m => m.family_id === currentUser.family_id));
    } else {
      loadRealMembers(currentUser.family_id);
    }
  };

  // Copy invite link
  const handleCopyInvite = () => {
    if (!currentUser) return;
    try {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(currentUser.family_id);
        setInviteCopied(true);
        setTimeout(() => setInviteCopied(false), 2000);
      } else {
        throw new Error('Clipboard API not available');
      }
    } catch (err) {
      console.error('Copy failed, falling back:', err);
      alert(`Your Family Workspace Invite Key is: ${currentUser.family_id}`);
    }
  };

  // Change Role action
  const handleToggleRole = async (memberId: string, currentRole: 'admin' | 'member') => {
    if (memberId === currentUser?.id) {
      alert('You cannot demote yourself. Another admin must change your role.');
      return;
    }

    const nextRole = currentRole === 'admin' ? 'member' : 'admin';
    setUpdatingMemberId(memberId);
    try {
      if (isMock) {
        mockDb.updateMemberRole(memberId, nextRole);
      } else if (supabase) {
        const { error } = await supabase
          .from('users')
          .update({ role: nextRole })
          .eq('id', memberId);
        if (error) throw error;
      }
      refreshMembers();
    } catch (err) {
      console.error(err);
      alert('Failed to update user role.');
    } finally {
      setUpdatingMemberId(null);
    }
  };

  // Remove member from family
  const handleRemoveMember = async (memberId: string) => {
    if (memberId === currentUser?.id) {
      alert('You cannot remove yourself from your family workspace.');
      return;
    }

    if (!confirm('Are you sure you want to remove this member from the family workspace? They will lose access to all shared documents.')) return;

    setUpdatingMemberId(memberId);
    try {
      if (isMock) {
        mockDb.deleteMember(memberId);
      } else if (supabase) {
        // Set family_id to null and role to member
        const { error } = await supabase
          .from('users')
          .update({ family_id: null, role: 'member', telegram_chat_id: null })
          .eq('id', memberId);
        if (error) throw error;
      }
      refreshMembers();
    } catch (err) {
      console.error(err);
      alert('Failed to remove member.');
    } finally {
      setUpdatingMemberId(null);
    }
  };

  // Save admin's own Telegram Chat ID
  const handleSaveTelegramId = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    const cleanChatId = telegramChatId.trim();
    if (cleanChatId && !/^-?\d+$/.test(cleanChatId)) {
      alert('Telegram Chat ID must be a valid number (only digits and an optional leading minus sign).');
      return;
    }

    setSavingTelegram(true);
    try {
      const dbChatId = cleanChatId || null;
      if (isMock) {
        // Mock save
        const storedDemo = localStorage.getItem('docvault-demo-user');
        if (storedDemo) {
          const parsed = JSON.parse(storedDemo);
          parsed.telegram_chat_id = dbChatId;
          localStorage.setItem('docvault-demo-user', JSON.stringify(parsed));
          setCurrentUser(parsed);
        }
        
        // Update mockDb members too if we are listed there
        const membersList = mockDb.getMembers();
        const updatedList = membersList.map(m => m.id === currentUser.id ? { ...m, telegram_chat_id: dbChatId } : m);
        localStorage.setItem('docvault-members', JSON.stringify(updatedList));
      } else if (supabase) {
        // Database save
        const { error } = await supabase
          .from('users')
          .update({ telegram_chat_id: dbChatId })
          .eq('id', currentUser.id);
        
        if (error) throw error;
        
        setCurrentUser(prev => prev ? { ...prev, telegram_chat_id: dbChatId } : null);
      }
      refreshMembers();
      alert('Telegram Integration Chat ID updated successfully.');
    } catch (err: any) {
      console.error(err);
      alert(`Failed to save Telegram Chat ID: ${err.message || 'unknown error'}`);
    } finally {
      setSavingTelegram(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center bg-background min-h-screen">
        <div className="text-center p-4">
          <span className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin block mx-auto mb-4"></span>
          <p className="text-sm font-semibold text-slate-400">Verifying administrator console credentials...</p>
        </div>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center bg-background px-4 text-center min-h-screen">
        <div className="glass-panel p-8 max-w-sm w-full border-red-900/30 space-y-5 shadow-xl animate-fade-in">
          <div className="w-12 h-12 rounded-xl bg-red-950/20 flex items-center justify-center border border-red-900/30 mx-auto text-red-400">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-100">Access Denied</h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            You do not have administrative privileges for this workspace. Only admin members can view settings and manage family directories.
          </p>
          <button
            onClick={() => router.push('/dashboard')}
            className="w-full py-2 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5"
            id="btn-access-denied-back"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Dashboard</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 bg-background text-foreground min-h-screen relative p-4">
      {/* Background decoration */}
      <div className="absolute top-0 right-0 w-[400px] h-[400px] rounded-full bg-accent/5 blur-[100px] pointer-events-none"></div>

      {/* Pane Layout Container */}
      <div className="max-w-4xl w-full mx-auto space-y-6 animate-slide-up">
        
        {/* Header toolbar */}
        <header className="glass-panel p-4 border-slate-900 light-theme:border-slate-200 flex justify-between items-center z-10">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/dashboard')}
              className="p-2 rounded-lg bg-slate-900/60 light-theme:bg-slate-100 hover:bg-slate-800 border border-slate-800 light-theme:border-slate-200 text-slate-400 hover:text-slate-100 cursor-pointer transition-all shadow-sm"
              title="Return to Dashboard"
              id="btn-admin-back"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              <h1 className="font-extrabold text-md text-slate-100 light-theme:text-slate-800">
                Workspace Admin Console
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Font Scale Control */}
            <select
              value={fontScale}
              onChange={(e) => setFontScale(e.target.value as any)}
              className="py-1.5 px-2.5 rounded-lg bg-slate-900/60 light-theme:bg-slate-100 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 light-theme:text-slate-700 cursor-pointer shadow-sm focus:outline-none focus:ring-1 focus:ring-primary/50"
              title="Adjust Font Size"
              id="select-font-scale-dashboard"
            >
              <option value="small" className="bg-slate-950 text-slate-200">A- (Small)</option>
              <option value="medium" className="bg-slate-950 text-slate-200">A (Medium)</option>
              <option value="large" className="bg-slate-950 text-slate-200">A+ (Large)</option>
            </select>

            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg bg-slate-900/60 light-theme:bg-slate-100 hover:bg-slate-850 border border-slate-800 text-slate-350 hover:text-primary transition-all cursor-pointer shadow-sm"
            >
              <Sun className="w-4 h-4 block light-theme:hidden text-amber-400" />
              <Moon className="w-4 h-4 hidden light-theme:block text-slate-800" />
            </button>
          </div>
        </header>

        {/* Console Grid Workspace */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* LEFT: Invite generator & Telegram configuration (Col 1) */}
          <div className="space-y-6">
            
            {/* Invite generator card */}
            <div className="glass-panel p-5 border-slate-900 light-theme:border-slate-200 space-y-4 h-fit">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-primary" />
                <h3 className="font-bold text-xs text-slate-300 light-theme:text-slate-500 uppercase tracking-wider">
                  Invite Family Members
                </h3>
              </div>
              <p className="text-[11px] text-slate-400 light-theme:text-slate-600 leading-relaxed">
                New members can join this family workspace during registration by typing the family invite key code.
              </p>

              <div className="p-3.5 rounded-lg bg-slate-950/60 light-theme:bg-slate-50 border border-slate-900 light-theme:border-slate-200 font-mono text-[11px] break-all relative group flex items-center justify-between">
                <span className="text-slate-300 light-theme:text-slate-700 font-bold select-all">
                  {currentUser?.family_id}
                </span>
                <button
                  onClick={handleCopyInvite}
                  className="p-1 rounded bg-slate-900 light-theme:bg-white border border-slate-800 light-theme:border-slate-200 text-slate-400 hover:text-primary transition-all cursor-pointer"
                  title="Copy code"
                  id="btn-copy-code-admin"
                >
                  {inviteCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>

              <div className="p-3 rounded-lg bg-slate-900/30 border border-slate-900 text-[10px] text-slate-500 space-y-1">
                <span className="font-semibold text-slate-400 block mb-0.5">How it works:</span>
                <p>1. Copy the 36-character key code above.</p>
                <p>2. Send it to your spouse, children, or family.</p>
                <p>3. They insert it when signing up to join this workspace.</p>
              </div>
            </div>

            {/* Telegram settings card */}
            <div className="glass-panel p-5 border-slate-900 light-theme:border-slate-200 space-y-4 h-fit">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-primary" />
                <h3 className="font-bold text-xs text-slate-300 light-theme:text-slate-500 uppercase tracking-wider">
                  My Telegram Integration
                </h3>
              </div>
              <p className="text-[11px] text-slate-400 light-theme:text-slate-600 leading-relaxed">
                Connect your account to the Telegram bot to send documents directly from your mobile phone.
              </p>

              <form onSubmit={handleSaveTelegramId} className="space-y-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Your Telegram Chat ID
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 59382103"
                    value={telegramChatId}
                    onChange={(e) => setTelegramChatId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-md glass-input text-xs font-mono"
                    id="input-telegram-chat-id"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingTelegram}
                  className="w-full py-1.5 px-3 rounded-lg bg-primary text-slate-950 hover:opacity-90 font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                  id="btn-save-telegram-id"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingTelegram ? 'Saving...' : 'Save Telegram ID'}</span>
                </button>
              </form>

              <div className="p-3 rounded-lg bg-slate-900/30 border border-slate-900 text-[10px] text-slate-550 space-y-1">
                <span className="font-semibold text-slate-400 block mb-0.5">Need a Chat ID?</span>
                <p>1. Open Telegram and find your bot.</p>
                <p>2. Send the command <code className="bg-slate-900 px-1 py-0.5 rounded font-mono">/start</code> or <code className="bg-slate-900 px-1 py-0.5 rounded font-mono">/link</code>.</p>
                <p>3. The bot will message you back with your unique Chat ID.</p>
                <p>4. Paste it above and save it.</p>
              </div>
            </div>

          </div>

          {/* RIGHT: Directory & Actions (Col 2) */}
          <div className="glass-panel md:col-span-2 p-5 border-slate-900 light-theme:border-slate-200 flex flex-col space-y-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              <h3 className="font-bold text-xs text-slate-300 light-theme:text-slate-500 uppercase tracking-wider">
                Family Directory ({members.length})
              </h3>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-900 light-theme:border-slate-200 bg-slate-950/30">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-900 light-theme:border-slate-200 text-slate-450 light-theme:text-slate-500 font-extrabold uppercase bg-slate-950/20">
                    <th className="py-2.5 px-3.5">Email Directory</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Telegram ID</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900 light-theme:divide-slate-200">
                  {members.map((member) => {
                    const isSelf = member.id === currentUser?.id;
                    return (
                      <tr key={member.id} className="hover:bg-slate-900/10 light-theme:hover:bg-slate-50/50">
                        {/* Email */}
                        <td className="py-3 px-3.5 text-slate-200 light-theme:text-slate-850 font-semibold max-w-[150px] truncate">
                          <span>{member.email}</span>
                          {isSelf && (
                            <span className="ml-1.5 px-1.5 py-0.2 rounded bg-primary/15 text-[9px] font-extrabold text-primary">
                              YOU
                            </span>
                          )}
                        </td>

                        {/* Role Status Badge */}
                        <td className="py-3 px-3">
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            member.role === 'admin' 
                              ? 'bg-purple-950/20 text-purple-400 border border-purple-900/30' 
                              : 'bg-slate-900 text-slate-400'
                          }`}>
                            {member.role === 'admin' ? (
                              <>
                                <Shield className="w-3 h-3 text-purple-400" />
                                <span>Administrator</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3 h-3 text-slate-400" />
                                <span>Member</span>
                              </>
                            )}
                          </span>
                        </td>

                        {/* Telegram Chat ID */}
                        <td className="py-3 px-3 text-slate-300 light-theme:text-slate-650 font-mono text-[11px]">
                          {member.telegram_chat_id ? (
                            <span className="bg-slate-900/50 light-theme:bg-slate-100 px-1.5 py-0.5 rounded border border-slate-850 light-theme:border-slate-200">
                              {member.telegram_chat_id}
                            </span>
                          ) : (
                            <span className="text-slate-500 italic text-[10px]">Not Linked</span>
                          )}
                        </td>

                        {/* Directory Actions */}
                        <td className="py-3 px-3 text-right space-x-2 whitespace-nowrap">
                          {/* Toggle role */}
                          <button
                            onClick={() => handleToggleRole(member.id, member.role)}
                            disabled={isSelf || updatingMemberId !== null}
                            className={`p-1.5 rounded-md text-xs font-bold border transition-all cursor-pointer ${
                              isSelf || updatingMemberId !== null
                                ? 'opacity-30 cursor-not-allowed border-transparent text-slate-650'
                                : member.role === 'admin'
                                ? 'border-purple-900/50 text-purple-400 hover:bg-purple-950/10'
                                : 'border-slate-800 light-theme:border-slate-250 text-slate-350 hover:text-slate-250 hover:border-slate-500'
                            }`}
                            title={member.role === 'admin' ? 'Demote to Member' : 'Promote to Administrator'}
                          >
                            {updatingMemberId === member.id ? (
                              <span className="w-3.5 h-3.5 border-2 border-purple-400 border-t-transparent rounded-full animate-spin inline-block"></span>
                            ) : (
                              <Award className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {/* Delete member */}
                          <button
                            onClick={() => handleRemoveMember(member.id)}
                            disabled={isSelf || updatingMemberId !== null}
                            className={`p-1.5 rounded-md border transition-all cursor-pointer ${
                              isSelf || updatingMemberId !== null
                                ? 'opacity-30 cursor-not-allowed border-transparent text-slate-650'
                                : 'border-red-900/40 text-red-400 hover:bg-red-950/20'
                            }`}
                            title="Remove Member from Family"
                          >
                            {updatingMemberId === member.id ? (
                              <span className="w-3.5 h-3.5 border-2 border-red-400 border-t-transparent rounded-full animate-spin inline-block"></span>
                            ) : (
                              <Trash2 className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}

