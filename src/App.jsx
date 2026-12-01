import React, { useState, useEffect, useRef, createContext, Suspense } from 'react';
import { supabase } from './lib/supabaseClient';
import { BarChart3, AlertCircle, ChevronLeft, Lock, Mail, RefreshCw, Home } from 'lucide-react';

// Views
import LandingView from './components/views/LandingView';
import Dashboard from './components/views/Dashboard';
import PracticeView from './components/views/PracticeView';
import AuthView from './components/views/AuthView';
import QuestionStudio from './components/views/QuestionStudio';
import PrintView from './components/views/PrintView';
import StudentLiveView from './components/views/StudentLiveView';
import TeacherLiveView from './components/views/TeacherLiveView';
import DoNowGrid from './components/views/DoNowGrid';
import LandscapeReport from './components/reports/LandscapeReport';
import ProfileView from './components/views/ProfileView';
import TimesTable from './components/views/TimesTable';
import TestLabView from './components/views/TestLabView';
import PresentationView from './components/views/PresentationView';
import ManipulativeSandboxView from './components/views/ManipulativeSandboxView';
import PosterNotesStudio from './components/views/PosterNotesStudio';

// Modals
import AboutModal from './components/modals/AboutModal';
import LgrModal from './components/modals/LgrModal';
import StatsModal from './components/modals/StatsModal';
import StreakModal from './components/modals/StreakModal';
import ContentModal from './components/modals/ContentModal';
import DetourModal from './components/modals/DetourModal';

// Data & Constants
import { UI_TEXT, LEVEL_DESCRIPTIONS, CATEGORIES } from './constants/localization';
import { getActivityDefinition } from './components/activities/registry/activityRegistry';

import { useSessionSync } from './hooks/useSessionSync';

// Dynamically load the Analytics component. If blocked, return an empty ghost component.
const IsolatedTracker = React.lazy(() =>
    import('@vercel/analytics/react')
        .then((mod) => ({ default: mod.Analytics }))
        .catch(() => ({ default: () => null }))
);

// Dynamically load the custom event tracker. If blocked, fail silently.
const safeTrack = (eventName, data) => {
    setTimeout(() => {
        import('@vercel/analytics')
            .then((mod) => {
                if (mod && mod.track) mod.track(eventName, data);
            })
            .catch(() => {});
    }, 100);
};
import PreferencesToggle from './components/ui/PreferencesToggle';
import SessionManager from './components/SessionManager';

// user counter/gatekeeper
import GhostRadioGatekeeper from './components/GhostRadioGatekeeper';

// Data, Constants & Rules
import { CONTENT_MAP } from './constants/content_map';
import { checkDetourTrigger, checkDetourCompletion } from './core/rules/ProgressionEngine';

export const PreferencesContext = createContext();

const EARLY_CONCEPT_MISS_THRESHOLD = 2;

const ResponsiveWrapper = ({ children, forceConstrain = false }) => {
    return (
        <div className={`w-full flex flex-col flex-1 ${forceConstrain ? 'overflow-hidden min-h-0 h-full' : ''}`}>
            {children}
        </div>
    );
};

// Fail-safe Rescue UI if an unhydrated or crashed view tries to render
const SessionRescueCard = ({ lang = 'sv', onGoHome }) => {
    return (
        <div className="min-h-[80vh] flex items-center justify-center p-6 text-center select-none animate-in fade-in">
            <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-[2.5rem] shadow-2xl p-10 border border-slate-200 dark:border-slate-800 flex flex-col items-center">
                <div className="w-14 h-14 bg-amber-50 dark:bg-amber-950/40 text-amber-500 rounded-2xl flex items-center justify-center mb-4">
                    <AlertCircle size={28} />
                </div>
                <h3 className="text-xl font-black uppercase tracking-tight text-slate-800 dark:text-slate-100 mb-2">
                    {lang === 'sv' ? "Sessionen avbröts" : "Session Interrupted"}
                </h3>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-6 leading-relaxed">
                    {lang === 'sv'
                        ? "Sidan laddades om eller förlorade kontakten med rummet. Ingen fara, du kan hoppa direkt tillbaka till översikten."
                        : "The page reloaded or lost connection with the active room. You can safely return to your dashboard."}
                </p>
                <button
                    onClick={onGoHome}
                    className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 cursor-pointer"
                >
                    <Home size={15} />
                    <span>{lang === 'sv' ? "Tillbaka till Översikten" : "Back to Dashboard"}</span>
                </button>
            </div>
        </div>
    );
};

function App() {
    // --- 1. AUTH & PROFILE STATE ---
    const [session, setSession] = useState(null);
    const [profile, setProfile] = useState(null);
    const [loadingProfile, setLoadingProfile] = useState(true);
    const [view, setView] = useState('landing');
    const currentUserRef = useRef(null);

    const [showExpired, setShowExpired] = useState(false);

    // GLOBAL PREFERENCES STATE (Defaults to Dark & Swedish)
    const [lang, setLang] = useState(() => localStorage.getItem('app_lang') || 'sv');
    const [theme, setTheme] = useState(() => localStorage.getItem('app_theme') || 'dark');
    const [sandboxLab, setSandboxLab] = useState('fractions');

    // Teacher buckets / groups
    const [studentBuckets, setStudentBuckets] = useState([]);
    const [loadingBuckets, setLoadingBuckets] = useState(false);

    const [isDetourModalOpen, setIsDetourModalOpen] = useState(false);
    const [pendingDetour, setPendingDetour] = useState(null);

    const [activeBucket, setActiveBucket] = useState(null);
    const [activeActivity, setActiveActivity] = useState(null);

    // React to theme changes
    useEffect(() => {
        const root = document.documentElement;
        if (theme === 'dark') {
            root.classList.add('dark');
        } else {
            root.classList.remove('dark');
        }
        localStorage.setItem('app_theme', theme);
    }, [theme]);

    // React to lang changes
    useEffect(() => {
        localStorage.setItem('app_lang', lang);
    }, [lang]);

    const toggleTheme = () => setTheme(prev => prev === 'dark' ? 'light' : 'dark');
    const toggleLang = () => setLang(prev => prev === 'sv' ? 'en' : 'sv');

    // --- 2. STUDENT & LIVE SESSION STATE ---
    const [studentMode, setStudentMode] = useState(null);
    const [activeClass, setActiveClass] = useState(null);
    const [activeRoom, setActiveRoom] = useState(null);
    const [studentAlias, setStudentAlias] = useState(localStorage.getItem('anpassa_alias') || '');
    const [reportData, setReportData] = useState(null);
    const [prefilledCode, setPrefilledCode] = useState('');

    // --- 3. GAMEPLAY STATE ---
    const [topic, setTopic] = useState('');
    const [level, setLevel] = useState(0);
    const [question, setQuestion] = useState(null);
    const [input, setInput] = useState('');
    const [feedback, setFeedback] = useState(null);
    const [loading, setLoading] = useState(false);
    const [streak, setStreak] = useState(0);
    const [totalCorrect, setTotalCorrect] = useState(0);
    const [revealedClues, setRevealedClues] = useState([]);
    const [isSolutionRevealed, setIsSolutionRevealed] = useState(false);
    const [usedHelp, setUsedHelp] = useState(false);
    const [useWordProblems, setUseWordProblems] = useState(false);

    // Deterministic Concept Toggle State ('default' | 'auto' | 'manual')
    const [includeConceptQuestions, setIncludeConceptQuestions] = useState(false);
    const [conceptToggleSource, setConceptToggleSource] = useState('default');
    const conceptToggleSourceRef = useRef('default');

    useEffect(() => {
        conceptToggleSourceRef.current = conceptToggleSource;
    }, [conceptToggleSource]);

    const setConceptMode = (enabled, source = 'manual') => {
        conceptToggleSourceRef.current = source;
        setConceptToggleSource(source);
        setIncludeConceptQuestions(Boolean(enabled));
    };

    const [activeUnitStepId, setActiveUnitStepId] = useState(null);

    // --- DETOUR / PREREQUISITE STATE ---
    const [isDetourActive, setIsDetourActive] = useState(false);
    const [originalTask, setOriginalTask] = useState(null);

    // --- 4. SESSION STATS & HISTORY ---
    const [sessionStats, setSessionStats] = useState({ attempted: 0, correctNoHelp: 0, correctHelp: 0, incorrect: 0, skipped: 0, maxStreak: 0 });
    const [granularStats, setGranularStats] = useState({});
    const [history, setHistory] = useState([]);
    const [levelUpAvailable, setLevelUpAvailable] = useState(false);

    // --- 5. MODALS & UI STATE ---
    const [aboutOpen, setAboutOpen] = useState(false);
    const [statsOpen, setStatsOpen] = useState(false);
    const [lgrOpen, setLgrOpen] = useState(false);
    const [contentOpen, setContentOpen] = useState(false);
    const [showStreakModal, setShowStreakModal] = useState(false);

    // --- 6. TOAST SYSTEM STATE ---
    const [toast, setToast] = useState(null);

    // --- 7. STUDIO & PRINT STATE ---
    const [savedPacket, setSavedPacket] = useState([]);
    const [editingSheetId, setEditingSheetId] = useState(null);
    const [savedSlides, setSavedSlides] = useState(null);
    const [savedBoardSettings, setSavedBoardSettings] = useState(null);
    const [sheetTitle, setSheetTitle] = useState("");
    const [studioMode, setStudioMode] = useState(null);
    const [includeAnswerKey, setIncludeAnswerKey] = useState(true);
    const [answerKeyStyle, setAnswerKeyStyle] = useState('compact');
    const [timerSettings, setTimerSettings] = useState({ duration: 0, remaining: 0, isActive: false });

    // --- 7b. POSTER & GUIDED NOTES STATE ---
    const [posterNotesState, setPosterNotesState] = useState({
        sheetId: null,
        title: '',
        packet: null,
        config: null
    });

    const handleOpenPosterNotes = (sheet = null) => {
        if (sheet) {
            const isPosterPacket = sheet.packet && !Array.isArray(sheet.packet) && sheet.packet.examples;
            setPosterNotesState({
                sheetId: sheet.id || null,
                title: sheet.title || '',
                packet: isPosterPacket ? sheet.packet : null,
                config: sheet.config || null
            });
        } else {
            setPosterNotesState({
                sheetId: null,
                title: '',
                packet: null,
                config: null
            });
        }
        setView('poster_notes');
    };

    const handleOpenLibrarySheet = (sheet) => {
        if (!sheet) return;

        if (sheet.type === 'poster_notes') {
            handleOpenPosterNotes(sheet);
            return;
        }

        if (sheet.type?.startsWith('activity')) {
            const actDef = getActivityDefinition(sheet.type);
            if (actDef) {
                const questions = Array.isArray(sheet.packet)
                    ? sheet.packet
                    : (sheet.packet?.tiles || sheet.packet?.livePacket || []);
                setActiveActivity({
                    key: actDef.key,
                    savedBoard: sheet,
                    sourcePacket: questions,
                    config: { initialQuestions: questions }
                });
            }
            return;
        }

        if (sheet.type === 'board') {
            const boardPacket = Array.isArray(sheet.packet)
                ? sheet.packet
                : (sheet.packet?.livePacket || []);
            setEditingSheetId(sheet.id || null);
            setSavedPacket(boardPacket);
            setSavedSlides(sheet.packet?.slides || null);
            setSavedBoardSettings(sheet.packet?.settings || null);
            setSheetTitle(sheet.title || (lang === 'sv' ? 'Presentationstavla' : 'Presentation Board'));
            setView('presentation');
            return;
        }

        const safePacket = Array.isArray(sheet.packet)
            ? sheet.packet
            : Array.isArray(sheet.packet?.tiles)
                ? sheet.packet.tiles
                : [];

        setEditingSheetId(sheet.id || null);
        setSavedPacket(safePacket);
        setSheetTitle(sheet.title || '');
        setStudioMode(sheet.type || 'worksheet');
        if (sheet.config?.includeAnswerKey !== undefined) {
            setIncludeAnswerKey(sheet.config.includeAnswerKey);
        }
        if (sheet.config?.answerKeyStyle !== undefined) {
            setAnswerKeyStyle(sheet.config.answerKeyStyle);
        }
        setView('question_studio');
    };

    // --- 8. BROWSER & FOCUS CONTEXT ---
    const [isFocused, setIsFocused] = useState(true);

    // --- 9. PRACTICE LAB PRE CONFIGS ---
    const [pendingLabConfig, setPendingLabConfig] = useState(null);
    const [labConfig, setLabConfig] = useState(null);

    const ui = UI_TEXT[lang];

    // --- 10. SESSION MANAGER ---
    const { setAppMode, syncNow, savePracticeEntry, saveFeatureState } = useSessionSync();
    const [questionStartTime, setQuestionStartTime] = useState(Date.now());

    // Flush on tab close
    useEffect(() => {
        const handleBeforeUnload = () => syncNow();
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [syncNow]);

    // Track mode switches automatically
    useEffect(() => {
        setAppMode(view);
    }, [view, setAppMode]);

    // Reset interaction timer when a new question loads
    useEffect(() => {
        if (question) setQuestionStartTime(Date.now());
    }, [question]);

    const formatTime = (s) => `${Math.floor(s/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`;

    const updateStats = (type) => {
        setSessionStats(prev => ({
            ...prev,
            attempted: type !== 'skipped' ? prev.attempted + 1 : prev.attempted,
            [type]: prev[type] + 1
        }));
        if (topic && level) {
            setGranularStats(prev => {
                const topicData = prev[topic] || {};
                const levelData = topicData[level] || { skipped: 0, incorrect: 0, correctHelp: 0, correctNoHelp: 0 };
                return { ...prev, [topic]: { ...topicData, [level]: { ...levelData, [type]: (levelData[type] || 0) + 1 } } };
            });
        }
    };

    // --- KICK LOGIC HANDLER ---
    const handleKick = async (alias) => {
        if (!activeRoom?.id) return;
        try {
            await supabase.from('responses').delete().eq('room_id', activeRoom.id).eq('student_alias', alias);

            const currentKicked = activeRoom.kicked_students || [];
            const { error } = await supabase
                .from('rooms')
                .update({ kicked_students: [...currentKicked, alias] })
                .eq('id', activeRoom.id);

            if (error) throw error;
            setActiveRoom(prev => ({ ...prev, kicked_students: [...currentKicked, alias] }));
        } catch (err) {
            console.error("Error kicking student:", err);
        }
    };

    const handleEndSession = async () => {
        if (!activeRoom?.id) return;

        try {
            const { error } = await supabase
                .from('rooms')
                .update({ status: 'closed' })
                .eq('id', activeRoom.id);

            if (error) throw error;
            setActiveRoom(prev => ({ ...prev, status: 'closed' }));
            setView('dashboard');
        } catch (err) {
            console.error("Error ending session:", err);
            alert(lang === 'sv' ? "Kunde inte avsluta sessionen." : "Could not end session.");
        }
    };

    // --- WORD PROBLEM & CONCEPT TOGGLE RE-FETCH ---
    const didMountWordProblemRef = useRef(false);
    useEffect(() => {
        if (!didMountWordProblemRef.current) {
            didMountWordProblemRef.current = true;
            return;
        }
        if (view === 'practice' && topic && level && question) {
            fetchQuestion(topic, level, lang, true, { hideConcept: !includeConceptQuestions });
        }
    }, [useWordProblems]);

    const didMountConceptToggleRef = useRef(false);
    useEffect(() => {
        if (!didMountConceptToggleRef.current) {
            didMountConceptToggleRef.current = true;
            return;
        }
        if (view === 'practice' && topic && level && question && !loading) {
            fetchQuestion(topic, level, lang, true, { hideConcept: !includeConceptQuestions });
        }
    }, [includeConceptQuestions]);

    // --- STUDENT REAL-TIME KICK LISTENER ---
    useEffect(() => {
        if (view === 'live_session' && activeRoom?.id && studentAlias) {
            const channel = supabase.channel(`room_kick_global`)
                .on('postgres_changes', {
                    event: 'DELETE',
                    schema: 'public',
                    table: 'responses'
                }, (payload) => {
                    if (
                        payload.old &&
                        payload.old.student_alias === studentAlias &&
                        payload.old.room_id === activeRoom.id
                    ) {
                        alert(lang === 'sv' ? "Sessionen avslutad för din del." : "Session ended for you.");
                        handleStudentExitLive();
                    }
                })
                .subscribe();

            return () => { supabase.removeChannel(channel); };
        }
    }, [view, activeRoom?.id, studentAlias, lang]);

    // RECOVERY ENGINE: Safe Room Rehydration from URL
    const hydrateLiveSessionByCode = async (code, currentUserId) => {
        if (!code) return false;
        try {
            let query = supabase.from('rooms').select('*').eq('class_code', code);
            if (currentUserId) {
                query = query.eq('teacher_id', currentUserId);
            }
            const { data: room, error } = await query.single();
            if (error || !room) return false;

            setActiveRoom(room);
            if (room.active_question_data?.packet) {
                setSavedPacket(room.active_question_data.packet);
            }
            if (room.title) {
                setSheetTitle(room.title);
            }
            return true;
        } catch (err) {
            console.warn("Could not hydrate room from code:", err);
            return false;
        }
    };

    // --- SMART NAVIGATION ENGINE (URL Deep-linking & Recovery) ---
    useEffect(() => {
        const handleUrlNavigation = async () => {
            const path = window.location.pathname.replace('/', '');
            const params = new URLSearchParams(window.location.search);

            // 1. Practice Lab Configs
            if (params.has('config')) {
                setPendingLabConfig(params.get('config'));
            }

            // 2. Room Recovery on Refresh
            const roomCode = params.get('room');
            if (roomCode) {
                const { data: { user } } = await supabase.auth.getUser();
                const restored = await hydrateLiveSessionByCode(roomCode, user?.id);
                if (restored) {
                    if (path === 'live_session') {
                        setView('live_session');
                        return;
                    }
                    setView('teacher_live');
                    return;
                }
            }

            // 3. Standard deep-linking logic
            if (path === 'lab') {
                setView('practice_lab');
            } else if (path === 'poster_notes') {
                setView(currentView => currentView === 'poster_notes' ? 'poster_notes' : 'dashboard');
            } else if (path) {
                setView(path);
            }

            if (params.has('topic')) setTopic(params.get('topic'));
            if (params.has('level')) setLevel(parseInt(params.get('level')));
        };

        window.addEventListener('popstate', handleUrlNavigation);
        handleUrlNavigation();

        return () => window.removeEventListener('popstate', handleUrlNavigation);
    }, []);

    // DYNAMIC BROWSER URL SYNC (Preserves active room parameter on live views)
    useEffect(() => {
        const baseUrl = `/${view === 'landing' ? '' : view}`;
        let queryParams = "";

        if (view === 'practice' && topic) {
            queryParams = `?topic=${topic}&level=${level}`;
        } else if ((view === 'teacher_live' || view === 'live_session') && activeRoom?.class_code) {
            queryParams = `?room=${activeRoom.class_code}`;
        }

        if (window.location.pathname + window.location.search !== baseUrl + queryParams) {
            window.history.pushState({ view, topic, level }, "", baseUrl + queryParams);
        }
    }, [view, topic, level, activeRoom?.class_code]);

    // --- WINDOW FOCUS ENGINE ---
    useEffect(() => {
        const handleFocus = () => setIsFocused(true);
        const handleBlur = () => setIsFocused(false);
        window.addEventListener('focus', handleFocus);
        window.addEventListener('blur', handleBlur);
        return () => {
            window.removeEventListener('focus', handleFocus);
            window.removeEventListener('blur', handleBlur);
        };
    }, []);

    // --- REFRESH HANDLERS ---
    const handleRefreshAllDoNow = async () => {
        if (!savedPacket.length) return;
        try {
            const requests = savedPacket.map(item => ({
                topic: item.topicId,
                variation: item.variationKey,
                lang: lang,
                level: item.resolvedData?.level || 1
            }));

            const res = await fetch('/api/batch', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ requests })
            });

            if (!res.ok) throw new Error("Batch refresh failed");
            const newResults = await res.json();

            const updatedPacket = savedPacket.map((item, idx) => ({
                ...item,
                id: `dn-batch-${Date.now()}-${idx}`,
                resolvedData: newResults[idx].resolvedData
            }));

            setSavedPacket(updatedPacket);
        } catch (e) {
            console.error("Batch refresh error:", e);
            alert(lang === 'sv' ? "Kunde inte ladda nya uppgifter." : "Failed to load new questions.");
        }
    };

    const handleRefreshOneDoNow = async (idx) => {
        const item = savedPacket[idx];
        if (!item) return;
        try {
            const res = await fetch(`/api/question?topic=${item.topicId}&variation=${item.variationKey}&lang=${lang}`);
            const newData = await res.json();

            const updatedPacket = [...savedPacket];
            updatedPacket[idx] = {
                ...item,
                id: `dn-single-${Date.now()}-${idx}`,
                resolvedData: newData
            };
            setSavedPacket(updatedPacket);
        } catch (e) {
            console.error("Single refresh failed:", e);
        }
    };

    // --- AUTH EFFECTS ---
    useEffect(() => {
        supabase.auth.getSession().then(({ data: { session: s } }) => {
            setSession(s);
            if (s) {
                currentUserRef.current = s.user.id;
                fetchProfile(s.user.id);
            }
            else setLoadingProfile(false);
        });

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, s) => {
            setSession(s);

            if (s) {
                const isSameUser = currentUserRef.current === s.user.id;
                currentUserRef.current = s.user.id;

                if (event === 'PASSWORD_RECOVERY') {
                    setView('profile');
                    fetchProfile(s.user.id);
                } else {
                    fetchProfile(s.user.id, isSameUser);
                }
            } else {
                currentUserRef.current = null;
                setProfile(null);
                setView('landing');
                setLoadingProfile(false);
            }
        });

        return () => subscription.unsubscribe();
    }, []);

    // --- PROFILE GATEKEEPER ---
    const fetchProfile = async (uid, isSilent = false) => {
        if (!isSilent) setLoadingProfile(true);

        try {
            const { data, error } = await supabase.from('profiles').select('*').eq('id', uid).single();
            if (error) throw error;

            setProfile(data);

            const isSetupIncomplete = !data || !data.subscription_status || !data.class_code;
            const isExpired = data?.subscription_status === 'expired' ||
                             (data?.subscription_end_date && new Date(data.subscription_end_date) < new Date());

            if (isExpired && data?.role === 'teacher') {
                setShowExpired(true);
                return;
            }

            setView(currentView => {
                if (currentView === 'profile') return 'profile';
                if (isSetupIncomplete) return 'auth';
                if (pendingLabConfig) return 'practice_lab';

                if (currentView === 'landing' || currentView === 'auth') {
                    if (topic && level) return 'practice';
                    return 'dashboard';
                }

                return currentView;
            });
        } catch (err) {
            console.error("Profile fetch error:", err);
        } finally {
            if (!isSilent) setLoadingProfile(false);
        }
    };

    // --- FETCH STUDENT BUCKETS ---
    useEffect(() => {
        const fetchStudentBuckets = async () => {
            if (view === 'dashboard' && profile?.role === 'student' && activeClass?.id) {
                setLoadingBuckets(true);
                try {
                    const now = new Date().toISOString();
                    const { data, error } = await supabase
                        .from('teacher_buckets')
                        .select('*')
                        .eq('teacher_id', activeClass.id)
                        .gt('expires_at', now)
                        .order('created_at', { ascending: false });

                    if (error) throw error;
                    setStudentBuckets(data || []);
                } catch (err) {
                    console.error("Error fetching buckets:", err);
                } finally {
                    setLoadingBuckets(false);
                }
            }
        };

        fetchStudentBuckets();
    }, [view, profile?.role, activeClass?.id]);

    const handleStudentExitLive = () => {
        setActiveRoom(null);
        setActiveClass(null);
        setActiveBucket(null);
        setStudentBuckets([]);
        setProfile(null);
        setStudentAlias('');
        setTopic('');
        setLevel(0);
        setQuestion(null);
        setStreak(0);
        setActiveUnitStepId(null);
        setPendingLabConfig(null);
        setIsDetourActive(false);
        setOriginalTask(null);
        setConceptMode(false, 'default');
        setTimerSettings(prev => ({ ...prev, isActive: false }));
        localStorage.removeItem('anpassa_alias');
        setView('landing');
    };

    const handleStartUnitCheckpoint = (configCode, stepId) => {
        setActiveUnitStepId(stepId);
        setPendingLabConfig(configCode);
        setView('practice_lab');
    };

    const goHome = (clearBucket = false) => {
        setStreak(0);
        setView('dashboard');
        setQuestion(null);
        setTimerSettings(prev => ({ ...prev, isActive: false }));
        if (clearBucket) {
            setActiveBucket(null);
        }
        setIsDetourActive(false);
        setOriginalTask(null);
        setConceptMode(false, 'default');
        setSandboxLab('fractions');
        setActiveUnitStepId(null);
        setPendingLabConfig(null);
    };

    const quitPractice = () => {
        setStreak(0);
        setView('dashboard');
        setQuestion(null);
        setTimerSettings(prev => ({ ...prev, isActive: false }));
        setIsDetourActive(false);
        setOriginalTask(null);
        setConceptMode(false, 'default');
        setActiveUnitStepId(null);
    };

    const markUnitStepComplete = (completedTopic, completedLevel, explicitId = null) => {
        if (!activeBucket || activeBucket === 'FREE_PLAY') return;
        const studentId = profile?.id || 'guest_student';
        const bucketId = activeBucket?.id || 'default_bucket';
        const storageKeyProgress = `progress_${studentId}_${bucketId}`;

        try {
            const raw = localStorage.getItem(storageKeyProgress);
            const current = raw ? JSON.parse(raw) : [];
            const idsToAdd = new Set(current);

            if (explicitId) {
                idsToAdd.add(explicitId);
            }

            const payloadParts = Array.isArray(activeBucket.payload) ? activeBucket.payload : [];
            payloadParts.forEach(part => {
                const steps = Array.isArray(part.steps) ? part.steps : [];
                steps.forEach(s => {
                    const sTopic = s.topic || s.topicId || part.topicId;
                    if (sTopic === completedTopic && Number(s.level) === Number(completedLevel)) {
                        if (s.id) idsToAdd.add(s.id);
                    }
                });
            });

            idsToAdd.add(`${completedTopic}_${completedLevel}`);
            idsToAdd.add(`step_prac_${completedTopic}_${completedLevel}`);

            const updated = Array.from(idsToAdd);
            localStorage.setItem(storageKeyProgress, JSON.stringify(updated));
        } catch (err) {
            console.error("Failed to sync unit progression:", err);
        }
    };

    const handleLaunchUnitStep = (step, part = null) => {
        if (!step) return;
        const stepType = step.type || (step.sheetId ? 'instruction' : 'practice');
        setActiveUnitStepId(step.id || null);

        if (stepType === 'practice') {
            const targetTopic = step.topic || step.topicId || part?.topicId;
            const targetLevel = Number(step.level) || 1;
            if (targetTopic) {
                setTopic(targetTopic);
                setLevel(targetLevel);
                setStreak(0);
                setConceptMode(false, 'default');
                setView('practice');
                if (timerSettings.duration > 0) {
                    setTimerSettings(prev => ({ ...prev, isActive: true, remaining: timerSettings.duration }));
                }
                fetchQuestion(targetTopic, targetLevel, lang, true, { hideConcept: true });
            }
        } else {
            setView('practice');
        }
    };

    const countConsecutiveMisses = (historyList, targetTopic, targetLevel) => {
        if (!Array.isArray(historyList) || !targetTopic) return 0;
        let count = 0;
        for (const entry of historyList) {
            if (!entry) break;
            if (entry.topic === targetTopic && Number(entry.level) === Number(targetLevel) && !entry.correct && !entry.skipped) {
                count += 1;
            } else {
                break;
            }
        }
        return count;
    };

    const handleSubmit = async (e, directInput) => {
        if (e) e.preventDefault();
        if (feedback === 'correct') return;
        let finalInput = directInput !== undefined ? directInput : input;
        if (!question || !finalInput) return;
        const helpUsed = revealedClues.length > 0 || isSolutionRevealed;

        try {
            const res = await fetch('/api/answer', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    answer: finalInput, token: question.token, streak, level, topic,
                    usedHelp: helpUsed, solutionUsed: isSolutionRevealed, attempts: (question.attempts || 0)
                })
            });
            const result = await res.json();

            const timeSpent = Math.round((Date.now() - questionStartTime) / 1000);
            savePracticeEntry(topic, level, result.correct, revealedClues.length, timeSpent);

            if (result.correct) {
                safeTrack('Answer_Correct', { topic: topic, level: level.toString(), mode: view });
                if (!isSolutionRevealed) {
                    setHistory(prev => [{ topic, level, correct: true, text: question.renderData.latex || question.renderData.description, clueUsed: helpUsed, time: Date.now() }, ...prev]);
                    setStreak(result.newStreak); setTotalCorrect(prev => prev + 1);
                    updateStats(helpUsed ? 'correctHelp' : 'correctNoHelp');

                    // Clear auto-enabled concept check once student answers correctly
                    if (conceptToggleSourceRef.current === 'auto') {
                        setConceptMode(false, 'default');
                    }

                    if (isDetourActive && checkDetourCompletion(result.newStreak)) {
                        setFeedback('correct');
                        setTimeout(() => {
                            alert(lang === 'sv' ? "Snyggt jobbat! Nu är du redo för den ursprungliga uppgiften igen." : "Great job! You're ready for the original task again.");
                            setIsDetourActive(false);
                            setConceptMode(false, 'default');
                            setTopic(originalTask.topic);
                            setLevel(originalTask.level);
                            setStreak(0);
                            fetchQuestion(originalTask.topic, originalTask.level, lang, true, { hideConcept: true });
                            setOriginalTask(null);
                        }, 1500);
                        return;
                    }

                    if (result.levelUp) {
                        setFeedback('correct');
                        setConceptMode(false, 'default');
                        if (activeBucket && activeBucket !== 'FREE_PLAY') {
                            markUnitStepComplete(topic, level, activeUnitStepId);
                        }

                        setTimeout(() => setLevelUpAvailable(true), 1000);
                        return;
                    }

                    if ([15, 25, 50].includes(result.newStreak)) setShowStreakModal(true);
                    else setTimeout(() => fetchQuestion(topic, level, lang), 1500);
                }
                setFeedback('correct');
            } else {
                const newHistoryEntry = { topic, level, correct: false, text: question.renderData.latex || question.renderData.description, clueUsed: helpUsed, time: Date.now() };
                const updatedHistory = [newHistoryEntry, ...history];
                setHistory(updatedHistory);

                setQuestion({ ...question, attempts: (question.attempts || 0) + 1 });
                updateStats('incorrect');
                if ((question.attempts || 0) + 1 >= 2) {
                    setRevealedClues(question.clues || []); setIsSolutionRevealed(true); setStreak(0);
                }
                setFeedback('incorrect'); setStreak(0);

                let detourTriggered = false;
                if (!isDetourActive) {
                    const detourCheck = checkDetourTrigger(updatedHistory, topic, level, CONTENT_MAP);
                    if (detourCheck.shouldDetour) {
                        detourTriggered = true;
                        setTimeout(() => {
                            setPendingDetour({
                                topic: detourCheck.detourTopic,
                                level: detourCheck.detourLevel
                            });
                            setIsDetourModalOpen(true);
                        }, 1500);
                    }
                }

                // Tier 1 Early Concept Check: after 2+ consecutive misses (before 6-miss detour),
                // open up concept questions automatically unless manually set by the user
                const recentMisses = countConsecutiveMisses(updatedHistory, topic, level);
                if (!detourTriggered && recentMisses >= EARLY_CONCEPT_MISS_THRESHOLD && conceptToggleSourceRef.current !== 'manual') {
                    setConceptMode(true, 'auto');
                }
            }
        } catch (e) { console.error(e); }
    };

    const handleHint = () => {
        if (question?.clues && revealedClues.length < question.clues.length) {
            setRevealedClues(prev => [...prev, question.clues[prev.length]]);
            setUsedHelp(true);
        }
    };

    const handleSolution = () => {
        if (question?.clues) {
            setRevealedClues(question.clues);
            setIsSolutionRevealed(true);
            setUsedHelp(true);
        }
    };

    const handleSkip = () => {
        setHistory(prev => [{ topic, level, correct: false, skipped: true, text: question.renderData.latex || question.renderData.description, time: Date.now() }, ...prev]);
        updateStats('skipped');
        fetchQuestion(topic, level, lang, true, { hideConcept: !includeConceptQuestions });
    };

    const handleChangeLevel = (delta) => {
        const maxLevel = Object.keys(LEVEL_DESCRIPTIONS[topic] || {}).length || 9;
        const newLvl = Math.max(1, Math.min(level + delta, maxLevel));

        if (newLvl !== level) {
            if (conceptToggleSourceRef.current === 'auto') {
                setConceptMode(false, 'default');
            }
            setLevel(newLvl);
            fetchQuestion(topic, newLvl, lang, true, {
                hideConcept: conceptToggleSourceRef.current === 'auto' ? true : !includeConceptQuestions
            });
        }
    };

    const fetchQuestion = async (t, l, lg, force = false, overrideOptions = {}) => {
        if (!force && (showStreakModal || levelUpAvailable)) return;
        const effectiveHideConcept = overrideOptions.hideConcept !== undefined
            ? Boolean(overrideOptions.hideConcept)
            : !includeConceptQuestions;

        setLoading(true); setFeedback(null); setInput(''); setRevealedClues([]); setUsedHelp(false); setIsSolutionRevealed(false); setLevelUpAvailable(false);
        try {
            const params = new URLSearchParams({
                topic: String(t),
                level: String(l),
                lang: String(lg),
                wordProblem: String(useWordProblems),
                hideConcept: String(effectiveHideConcept)
            });
            if (force) {
                params.set('force', 'true');
                params.set('t', String(Date.now()));
            }

            const res = await fetch(`/api/question?${params.toString()}`);

            if (!res.ok) {
                console.error(`Backend returned status ${res.status}`);
                setQuestion(null);
                return;
            }

            const data = await res.json();
            setQuestion(data);
        } catch (e) {
            console.error("CRITICAL CLIENT FETCH ERROR:", e);
            setQuestion(null);
        } finally { setLoading(false); }
    };

    const startPractice = () => {
        if (topic && level) {
            setStreak(0);
            if (conceptToggleSourceRef.current === 'auto') {
                setConceptMode(false, 'default');
            }
            setView('practice');
            if (timerSettings.duration > 0) setTimerSettings(prev => ({ ...prev, isActive: true, remaining: timerSettings.duration }));
            fetchQuestion(topic, level, lang, true, {
                hideConcept: conceptToggleSourceRef.current === 'auto' ? true : !includeConceptQuestions
            });
        }
    };

    const handleRelaunchSession = async (roomData) => {
        setLoadingProfile(true);
        try {
            let aqd = roomData.active_question_data;
            if (typeof aqd === 'string') {
                try { aqd = JSON.parse(aqd); } catch (e) { aqd = {}; }
            }

            const rawMode = aqd?.mode || roomData.mode;

            if (rawMode?.startsWith('activity_')) {
                const gameKey = rawMode.replace(/^activity_/, '');

                let rawList =
                    aqd?.packet ||
                    aqd?.livePacket ||
                    aqd?.board?.tiles ||
                    roomData.packet ||
                    [];

                if ((!rawList || rawList.length === 0) && roomData.active_worksheet_id) {
                    const { data: sheet } = await supabase
                        .from('saved_sheets')
                        .select('packet')
                        .eq('id', roomData.active_worksheet_id)
                        .maybeSingle();

                    if (sheet?.packet) {
                        rawList = Array.isArray(sheet.packet) ? sheet.packet : (sheet.packet.livePacket || sheet.packet.tiles || []);
                    }
                }

                if ((!rawList || rawList.length === 0) && aqd?.activeQuestion) {
                    rawList = [aqd.activeQuestion];
                }

                const safePacketArray = Array.isArray(rawList)
                    ? rawList
                    : (typeof rawList === 'object' && rawList !== null ? Object.values(rawList) : []);

                const normalizedRoom = {
                    ...roomData,
                    active_question_data: {
                        ...aqd,
                        packet: safePacketArray,
                        livePacket: safePacketArray
                    }
                };

                setActiveRoom(normalizedRoom);
                setActiveActivity({
                    key: gameKey,
                    session: normalizedRoom,
                    sourcePacket: safePacketArray,
                    config: {
                        initialQuestions: safePacketArray
                    },
                    isLiveHost: true
                });
                return;
            }

            if (roomData.status === 'active') {
                const packet = aqd?.packet || [];
                setSavedPacket(Array.isArray(packet) ? packet : []);
                setSheetTitle(roomData.title || "");
                setActiveRoom(roomData);
                setView('teacher_live');
            } else {
                const newCode = Math.random().toString(36).substring(2, 8).toUpperCase();
                const { data, error } = await supabase.from('rooms').insert([{
                    teacher_id: profile.id,
                    class_code: newCode,
                    status: 'active',
                    title: roomData.title,
                    active_question_data: aqd
                }]).select().single();
                if (error) throw error;
                const packet = aqd?.packet || [];
                setSavedPacket(Array.isArray(packet) ? packet : []);
                setSheetTitle(roomData.title || "");
                setActiveRoom(data);
                setView('teacher_live');
            }
        } catch (err) {
            console.error("Relaunch failed:", err);
            alert("Kunde inte hantera sessionen: " + err.message);
        } finally {
            setLoadingProfile(false);
        }
    };

    const extractRoomPacketArray = async (roomData) => {
        let aqd = roomData?.active_question_data;
        if (typeof aqd === 'string') {
            try { aqd = JSON.parse(aqd); } catch { aqd = {}; }
        }

        let rawList =
            aqd?.packet ||
            aqd?.livePacket ||
            aqd?.board?.tiles ||
            roomData?.packet ||
            [];

        if ((!rawList || rawList.length === 0) && roomData?.active_worksheet_id) {
            const { data: sheet } = await supabase
                .from('saved_sheets')
                .select('packet')
                .eq('id', roomData.active_worksheet_id)
                .maybeSingle();

            if (sheet?.packet) {
                rawList = Array.isArray(sheet.packet)
                    ? sheet.packet
                    : (sheet.packet.livePacket || sheet.packet.tiles || []);
            }
        }

        if ((!rawList || rawList.length === 0) && aqd?.activeQuestion) {
            rawList = [aqd.activeQuestion];
        }

        if (Array.isArray(rawList)) return rawList;
        if (rawList && typeof rawList === 'object') return Object.values(rawList);
        return [];
    };

    const handleViewArchiveReport = async (archivedRoom) => {
        setLoadingProfile(true);
        try {
            const { data: responses, error } = await supabase
                .from('responses')
                .select('*')
                .eq('room_id', archivedRoom.id);
            if (error) throw error;

            const safePacket = await extractRoomPacketArray(archivedRoom);
            setActiveRoom(archivedRoom);
            setSavedPacket(safePacket);
            setReportData(Array.isArray(responses) ? responses : []);
            setView('live_report');
        } catch (e) {
            console.error("Archive report error:", e);
            alert(lang === 'sv' ? "Kunde inte hämta rapporten." : "Could not fetch report.");
        } finally {
            setLoadingProfile(false);
        }
    };

    const handleEditArchivedPacket = async (archivedRoom) => {
        const safePacket = await extractRoomPacketArray(archivedRoom);
        if (!safePacket.length) return;
        setEditingSheetId(null);
        setSavedPacket(safePacket);
        setSheetTitle(archivedRoom.title || "Kopia av " + archivedRoom.class_code);
        let aqd = archivedRoom.active_question_data;
        if (typeof aqd === 'string') {
            try { aqd = JSON.parse(aqd); } catch { aqd = {}; }
        }
        const mode = aqd?.mode || 'worksheet';
        setStudioMode(mode);
        setView('question_studio');
    };

    // --- TIMER ENGINE ---
    useEffect(() => {
        let interval;
        if (view === 'practice' && isFocused && timerSettings.isActive && timerSettings.remaining > 0) {
            interval = setInterval(() => {
                setTimerSettings(prev => ({ ...prev, remaining: prev.remaining - 1 }));
            }, 1000);
        } else if (timerSettings.remaining === 0 && timerSettings.isActive) {
            setTimerSettings(prev => ({ ...prev, isActive: false }));
            alert(lang === 'sv' ? "Tiden är slut!" : "Time is up!");
        }
        return () => clearInterval(interval);
    }, [timerSettings.isActive, timerSettings.remaining, view, isFocused]);

    useEffect(() => {
        if (view === 'practice' && topic && level && !question && !loading) {
            fetchQuestion(topic, level, lang, false, { hideConcept: !includeConceptQuestions });
        }
    }, [view, topic, level, lang]);

    if (loadingProfile) return <div className="h-screen flex items-center justify-center bg-[#f9fbf7]"><div className="animate-spin h-10 w-10 border-4 border-emerald-600 border-t-transparent rounded-full" /></div>;

    if (showExpired) {
        return (
            <div className="min-h-screen bg-[#f9fbf7] flex flex-col items-center justify-center p-6 font-sans text-center">
                <div className="w-full max-w-md bg-white rounded-[3.5rem] shadow-2xl p-12 border border-rose-50 animate-in fade-in zoom-in-95 duration-500">
                    <div className="w-16 h-16 bg-rose-50 text-rose-500 rounded-2xl flex items-center justify-center mx-auto mb-6">
                        <Lock size={32} />
                    </div>
                    <h2 className="text-3xl font-bold uppercase italic tracking-tighter text-slate-800 mb-4">
                        {lang === 'sv' ? "Prenumeration Utgången" : "Subscription Expired"}
                    </h2>
                    <p className="text-sm font-medium text-slate-500 mb-8 leading-relaxed">
                        {lang === 'sv'
                            ? "Din tillgång till plattformen har löpt ut. Vänligen kontakta support för att förnya din licens och återfå åtkomst till dina klassrum."
                            : "Your access to the platform has expired. Please contact support to renew your license and regain access to your classrooms."}
                    </p>
                    <a href="mailto:anpassa@proton.me" className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold uppercase tracking-widest hover:bg-slate-800 transition-all flex items-center justify-center gap-2 mb-6 shadow-lg">
                        <Mail size={18} /> {lang === 'sv' ? "Kontakta Support" : "Contact Support"}
                    </a>
                    <button onClick={() => { supabase.auth.signOut(); setShowExpired(false); setView('landing'); }} className="text-xs font-bold text-slate-400 uppercase tracking-widest hover:text-rose-500 transition-colors">
                        {lang === 'sv' ? "Logga ut och gå tillbaka" : "Sign out & go back"}
                    </button>
                </div>
            </div>
        );
    }

    if (view === 'landing' && !session) return (
        <LandingView
            lang={lang}
            onTeacherLogin={() => setView('auth')}
            onStudentJoin={(m, code) => {
                setStudentMode(m);
                setPrefilledCode(code);
                setView('auth');
            }}
        />
    );

    if (view === 'auth') {
        return (
            <AuthView
                lang={lang}
                studentMode={studentMode}
                initialCode={prefilledCode}
                onBack={() => setView('landing')}
                onSuccess={(data) => {
                    if (data.role === 'student') {
                        setActiveClass(data.class);
                        setProfile({ role: 'student', subscription_status: 'active' });

                        if (pendingLabConfig) {
                            setView('practice_lab');
                        } else if (topic && level) {
                            setView('practice');
                        } else {
                            setView('dashboard');
                        }
                    } else if (data.role === 'live') {
                        setActiveRoom(data.room);
                        setStudentAlias(data.student_name);
                        localStorage.setItem('anpassa_alias', data.student_name);
                        setView('live_session');
                    } else if (data.role === 'teacher') {
                        fetchProfile(data.user.id);
                    }
                }}
            />
        );
    }

    let activeCategoryLabel = '';
    let activeTopicLabel = '';
    let activeThemeColor = 'emerald';

    if (view === 'practice' && topic) {
        if (isDetourActive) {
            activeCategoryLabel = lang === 'sv' ? 'Uppvärmning' : 'Warm-up';
            activeThemeColor = 'amber';
            const tData = CONTENT_MAP.flatMap(c => c.topics).find(t => t.id === topic);
            activeTopicLabel = tData?.label[lang] || topic;
        } else {
            const catKey = Object.keys(CATEGORIES).find(key =>
                CATEGORIES[key]?.topics?.some(t => t.id === topic)
            );
            if (catKey) {
                activeCategoryLabel = CATEGORIES[catKey].label[lang];
                activeThemeColor = CATEGORIES[catKey].color || 'emerald';
                const tData = CATEGORIES[catKey].topics.find(t => t.id === topic);
                activeTopicLabel = tData?.label[lang] || topic;
            }
        }
    }

    const activeStudentCode = (profile?.role === 'student' && activeClass?.class_code)
        ? activeClass.class_code
        : (view === 'live_session' && studentAlias && activeRoom?.class_code)
            ? activeRoom.class_code
            : null;

    return (
        <PreferencesContext.Provider value={{ theme, toggleTheme, lang, toggleLang }}>
            <div className="layout-app min-h-screen flex flex-col font-sans transition-colors duration-500">

                {activeStudentCode && (
                    <SessionManager teacherCode={activeStudentCode} lang={lang} />
                )}

                <AboutModal visible={aboutOpen} onClose={() => setAboutOpen(false)} ui={ui} />
                <LgrModal visible={lgrOpen} onClose={() => setLgrOpen(false)} ui={ui} />
                <ContentModal visible={contentOpen} onClose={() => setContentOpen(false)} />
                <StatsModal visible={statsOpen} stats={sessionStats} granularStats={granularStats} lang={lang} ui={ui} onClose={() => setStatsOpen(false)} title={ui.stats_title} />
                <StreakModal
                    visible={showStreakModal}
                    onClose={() => {
                        setShowStreakModal(false);
                        fetchQuestion(topic, level, lang);
                    }}
                    streak={streak}
                    ui={ui}
                />

                {(view === 'dashboard' || view === 'practice' || view === 'times_table' || view === 'practice_lab') &&
                !activeActivity &&
                view !== 'teacher_live' &&
                view !== 'live_session' && (
                    <header className="sticky top-2 z-40 w-full border-b border-[var(--border-main)] header-glass transition-colors duration-500">
                        <div className="max-w-[1400px] mx-auto w-full px-3 sm:px-5 py-0 flex flex-row items-center justify-between relative">
                            <div className="flex-1 flex justify-start">
                                {view === 'practice' || view === 'times_table' ? (
                                    <button
                                        onClick={() => {
                                            if (view === 'practice') {
                                                quitPractice();
                                            } else {
                                                goHome(false);
                                            }
                                        }}
                                        className="flex items-center gap-1.5 text-[var(--text-muted)] hover:text-[var(--text-main)] font-bold text-[11px] uppercase tracking-widest transition-all group shrink-0"
                                    >
                                        <div className="w-7 h-7 rounded-full bg-[var(--bg-card)] flex items-center justify-center shadow-sm border border-[var(--border-main)] group-hover:shadow-md">
                                            <ChevronLeft size={14}/>
                                        </div>
                                        <span className="hidden sm:inline-block truncate max-w-[200px]">
                                            {view === 'practice' && activeBucket && activeBucket !== 'FREE_PLAY'
                                                ? (activeBucket.name || (lang === 'sv' ? 'Områdesöversikt' : 'Unit Overview'))
                                                : (lang === 'sv' ? 'Tillbaka' : 'Back')}
                                        </span>
                                    </button>
                                ) : (
                                    <div className="flex items-center gap-2.5">
                                        <h1 className="text-lg sm:text-xl font-extrabold text-[#10b981] tracking-tighter cursor-pointer uppercase italic shrink-0" onClick={() => goHome(false)}>
                                            ANPASSA
                                        </h1>
                                        {profile?.role === 'student' && activeClass?.class_code && (
                                            <span className="px-2 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-main)] text-[10px] font-mono font-bold tracking-widest text-[var(--text-muted)] uppercase">
                                                {activeClass.class_code}
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>

                            {view === 'practice' && (
                                <div className="absolute left-1/2 -translate-x-1/2 flex items-center pointer-events-none text-center">
                                    <span className="text-emerald-600 dark:text-emerald-400 font-black tracking-[0.25em] uppercase text-xs sm:text-sm select-none drop-shadow-2xs">
                                        ANPASSA
                                    </span>
                                </div>
                            )}

                            <div className="flex-1 flex flex-row items-center gap-2 sm:gap-3 justify-end flex-wrap sm:flex-nowrap">
                                <PreferencesToggle />

                                {(session || profile?.role === 'student') && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (session) {
                                                supabase.auth.signOut();
                                            } else {
                                                handleStudentExitLive();
                                            }
                                        }}
                                        className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-surface)] hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-[var(--border-main)] hover:border-rose-300 text-[10px] font-bold text-[var(--text-muted)] hover:text-rose-600 dark:hover:text-rose-400 uppercase tracking-wider transition-colors cursor-pointer"
                                    >
                                        {session
                                            ? (lang === 'sv' ? 'Logga ut' : 'Log out')
                                            : (lang === 'sv' ? 'Byt klass / Logga ut' : 'Switch Class / Log out')}
                                    </button>
                                )}
                            </div>
                        </div>
                    </header>
                )}

            <div className="flex-1 flex flex-col relative overflow-x-hidden">
                {activeActivity ? (() => {
                    const def = getActivityDefinition(activeActivity.key);
                    if (!def?.TeacherEngine) return null;
                    const Engine = def.TeacherEngine;

                    return (
                        <Engine
                            initialConfig={activeActivity.config || {}}
                            savedBoard={activeActivity.savedBoard || null}
                            sourcePacket={activeActivity.sourcePacket || []}
                            session={activeActivity.session || null}
                            isLiveHost={Boolean(activeActivity.isLiveHost && activeActivity.session?.id)}
                            profile={profile}
                            onClose={() => {
                                setActiveActivity(null);
                                setActiveRoom(null);
                                setView('dashboard');
                            }}
                            lang={lang}
                        />
                    );
                })() : view === 'dashboard' ? (
                    <ResponsiveWrapper>
                        {(() => {
                            const isStudent = profile?.role === 'student';
                            const now = new Date();
                            const activeStudentBuckets = isStudent
                                ? (studentBuckets || []).filter(
                                      b => b.is_visible && (!b.expires_at || new Date(b.expires_at) > now)
                                  )
                                : [];

                            const dashboardNode = (
                                <Dashboard
                                    profile={profile}
                                    lang={lang}
                                    selectedTopic={topic}
                                    selectedLevel={level}
                                    userRole={profile?.role || 'student'}
                                    activeBucket={activeBucket}
                                    studentBuckets={activeStudentBuckets}
                                    loadingBuckets={loadingBuckets}
                                    folderOrder={activeClass?.folder_order || []}
                                    onSelectBucket={(bucket) => setActiveBucket(bucket)}
                                    onResumeUnitStep={(bucket, step) => {
                                        setActiveBucket(bucket);
                                        handleLaunchUnitStep(step);
                                    }}
                                    onBackToGateway={activeStudentBuckets.length > 0 ? () => setActiveBucket(null) : null}
                                    onSelect={(t, l) => {
                                        if (conceptToggleSourceRef.current === 'auto') {
                                            setConceptMode(false, 'default');
                                        }
                                        setTopic(t);
                                        setLevel(l);
                                    }}
                                    onStartUnitStep={handleLaunchUnitStep}
                                    onStart={startPractice}
                                    onStartCheckpoint={handleLaunchUnitStep}
                                    ui={ui}
                                    onStudioOpen={(mode = null) => {
                                        setEditingSheetId(null);
                                        if (mode === 'board') {
                                            setEditingSheetId(null);
                                            setSavedSlides(null);
                                            setSavedBoardSettings(null);
                                            setSavedPacket([]);
                                            setSheetTitle(lang === 'sv' ? 'Presentationstavla' : 'Presentation Board');
                                            setView('presentation');
                                            return;
                                        }
                                        setStudioMode(mode);
                                        if (!mode) {
                                            setSavedPacket([]);
                                            setSheetTitle("");
                                        }
                                        setView('question_studio');
                                    }}
                                    onLabOpen={() => setView('practice_lab')}
                                    onProfileOpen={() => setView('profile')}
                                    onTimesTableOpen={() => setView('times_table')}
                                    onFractionLabOpen={() => {
                                        setSandboxLab('fractions');
                                        setView('sandbox');
                                    }}
                                    onWhiteboardOpen={() => {
                                        setEditingSheetId(null);
                                        setSavedSlides(null);
                                        setSavedBoardSettings(null);
                                        setSavedPacket([]);
                                        setSheetTitle(lang === 'sv' ? 'Presentationstavla' : 'Presentation Board');
                                        setView('presentation');
                                    }}
                                    onRelaunch={handleRelaunchSession}
                                    onViewReport={handleViewArchiveReport}
                                    onEdit={handleEditArchivedPacket}
                                    onStatsOpen={() => setStatsOpen(true)}
                                    onLgrOpen={() => setLgrOpen(true)}
                                    onAboutOpen={() => setAboutOpen(true)}
                                    onContentOpen={() => setContentOpen(true)}
                                    onOpenPosterNotes={handleOpenPosterNotes}
                                    onOpenLibrarySheet={handleOpenLibrarySheet}
                                    timerSettings={timerSettings}
                                    toggleTimer={(m) => setTimerSettings({ duration: m * 60, remaining: m * 60, isActive: m > 0 })}
                                    resetTimer={() => setTimerSettings({ duration: 0, remaining: 0, isActive: false })}
                                />
                            );

                            if (isStudent && activeClass?.class_code) {
                                return (
                                    <GhostRadioGatekeeper
                                        classCode={activeClass.class_code}
                                        lang={lang}
                                        onDisconnect={handleStudentExitLive}
                                    >
                                        {dashboardNode}
                                    </GhostRadioGatekeeper>
                                );
                            }

                            return dashboardNode;
                        })()}
                    </ResponsiveWrapper>
                ) : view === 'profile' ? (
                    <ProfileView profile={profile} onBack={() => { fetchProfile(session.user.id); setView('dashboard'); }} lang={lang} />
                ) : view === 'presentation' ? (
                    <PresentationView
                        packet={savedPacket}
                        initialSlides={savedSlides}
                        initialSettings={savedBoardSettings}
                        boardId={editingSheetId}
                        sheetTitle={sheetTitle}
                        lang={lang}
                        onClose={() => {
                            setEditingSheetId(null);
                            setSavedSlides(null);
                            setSavedBoardSettings(null);
                            setView('dashboard');
                        }}
                    />
                ) : view === 'poster_notes' ? (
                    <ResponsiveWrapper forceConstrain={true}>
                        <PosterNotesStudio
                            profile={profile}
                            lang={lang}
                            initialSheetId={posterNotesState.sheetId || null}
                            initialTitle={posterNotesState.title || ''}
                            initialPacket={posterNotesState.packet || null}
                            initialConfig={posterNotesState.config || null}
                            onClose={() => {
                                setPosterNotesState({ sheetId: null, title: '', packet: null, config: null });
                                setView('dashboard');
                            }}
                        />
                    </ResponsiveWrapper>
                ) : view === 'sandbox' ? (
                    <ManipulativeSandboxView
                        labType={sandboxLab}
                        lang={lang}
                        onBack={() => setView('dashboard')}
                    />
                ) : view === 'times_table' ? (
                    <TimesTable
                        lang={lang}
                        onBack={() => setView('dashboard')}
                    />
                ) : view === 'practice' ? (
                    <ResponsiveWrapper>
                        <PracticeView
                            lang={lang} ui={ui} question={question} loading={loading} feedback={feedback} streak={streak} input={input} setInput={setInput}
                            handleSubmit={handleSubmit} handleHint={handleHint} handleSolution={handleSolution} handleSkip={handleSkip}
                            handleChangeLevel={handleChangeLevel}
                            revealedClues={revealedClues} uiState={{ history, topic, level }}
                            actions={{ retry: (f) => fetchQuestion(topic, level, lang, f, { hideConcept: !includeConceptQuestions }), goBack: quitPractice }}
                            isSolutionRevealed={isSolutionRevealed} timerSettings={timerSettings} formatTime={formatTime}
                            toast={toast}
                            useWordProblems={useWordProblems}
                            setUseWordProblems={setUseWordProblems}
                            includeConceptQuestions={includeConceptQuestions}
                            setIncludeConceptQuestions={(nextVal) => setConceptMode(nextVal, 'manual')}
                            conceptToggleSource={conceptToggleSource}
                            setConceptToggleSource={setConceptToggleSource}
                            levelUpAvailable={levelUpAvailable}
                            setLevelUpAvailable={setLevelUpAvailable}
                            activeBucket={activeBucket}
                            isDetourActive={isDetourActive}
                            profile={profile}
                            activeClass={activeClass}
                            activeUnitStepId={activeUnitStepId}
                            onSelectUnitStep={handleLaunchUnitStep}
                            onBackToRoadmap={quitPractice}
                        />
                    </ResponsiveWrapper>
                ) : view === 'question_studio' ? (
                    <ResponsiveWrapper forceConstrain={true}>
                        <QuestionStudio
                            profile={profile} ui={ui} lang={lang} initialSheetId={editingSheetId} initialPacket={savedPacket} setInitialPacket={setSavedPacket}
                            sheetTitle={sheetTitle} setSheetTitle={setSheetTitle} studioMode={studioMode} setStudioMode={setStudioMode}
                            includeAnswerKey={includeAnswerKey} setIncludeAnswerKey={setIncludeAnswerKey} answerKeyStyle={answerKeyStyle}
                            setAnswerKeyStyle={setAnswerKeyStyle}
                            onClose={() => {
                                setEditingSheetId(null);
                                setView('dashboard');
                            }}
                            onOpenPosterNotes={handleOpenPosterNotes}
                            onWorksheetGenerate={(p) => {
                                setSavedPacket(p);
                                setView('print');
                                safeTrack('Worksheet_Generated', { size: p.length.toString() });
                                saveFeatureState('worksheet_export', { count: 1, avg_size: p.length });
                            }}
                            onDoNowGenerate={(conf, pack, liveData) => {
                                if (liveData?.room) {
                                    setActiveRoom(liveData.room);
                                    setSavedPacket(liveData.packet);
                                    setView('teacher_live');
                                } else if (pack) {
                                    setSavedPacket(pack);
                                    if (conf?.title) setSheetTitle(conf.title);
                                    setView('do_now');
                                    safeTrack('DoNow_Generated', { size: pack.length.toString() });
                                    saveFeatureState('donow_generation', { count: 1, size: pack.length });
                                }
                            }}
                        />
                    </ResponsiveWrapper>
                ) : view === 'print' ? (
                    <PrintView packet={savedPacket} title={sheetTitle} lang={lang} onBack={() => setView('question_studio')} includeAnswerKey={includeAnswerKey} answerKeyStyle={answerKeyStyle} />
                ) : view === 'do_now' ? (
                    <DoNowGrid questions={savedPacket} ui={ui} lang={lang} onBack={() => setView('question_studio')} onClose={() => setView('dashboard')} onRefreshAll={handleRefreshAllDoNow} onRefreshOne={handleRefreshOneDoNow} />
                ) : view === 'practice_lab' ? (
                    <ResponsiveWrapper>
                        <TestLabView
                            configCode={pendingLabConfig}
                            profile={profile}
                            lang={lang}
                            activeBucket={activeBucket}
                            activeUnitStepId={activeUnitStepId}
                            onBack={() => {
                                setPendingLabConfig(null);
                                setActiveUnitStepId(null);
                                setView('dashboard');
                            }}
                        />
                    </ResponsiveWrapper>
                ) : view === 'live_session' && activeRoom ? (
                    <ResponsiveWrapper>
                        <GhostRadioGatekeeper
                            classCode={activeRoom.class_code}
                            lang={lang}
                            onDisconnect={handleStudentExitLive}
                        >
                            <StudentLiveView
                                session={activeRoom}
                                packet={activeRoom.active_question_data?.packet || []}
                                lang={lang}
                                studentAlias={studentAlias}
                                onBack={handleStudentExitLive}
                            />
                        </GhostRadioGatekeeper>
                    </ResponsiveWrapper>
                ) : view === 'teacher_live' && activeRoom ? (
                    <TeacherLiveView
                        session={activeRoom}
                        packet={savedPacket}
                        lang={lang}
                        onEnd={handleEndSession}
                        onKick={handleKick}
                        onCreateReport={(res) => { setReportData(res); setView('live_report'); }}
                        teacherClassCode={profile?.class_code}
                    />
                ) : view === 'live_report' && activeRoom && reportData ? (
                    <LandscapeReport
                        session={activeRoom}
                        packet={Array.isArray(savedPacket) ? savedPacket : []}
                        responses={reportData}
                        onClose={() => {
                            if (activeRoom.status === 'closed') {
                                setView('dashboard');
                                setActiveRoom(null);
                                setReportData(null);
                            } else {
                                setView('teacher_live');
                            }
                        }}
                        lang={lang}
                    />
                ) : (
                    <SessionRescueCard
                        lang={lang}
                        onGoHome={goHome}
                    />
                )}
            </div>

            <DetourModal
                isOpen={isDetourModalOpen}
                lang={lang}
                onAskCoach={() => {
                    setIsDetourModalOpen(false);
                    setPendingDetour(null);
                    setHistory([]);
                }}
                onAcceptDetour={() => {
                    setIsDetourModalOpen(false);
                    if (pendingDetour) {
                        setOriginalTask({ topic, level });
                        setIsDetourActive(true);
                        setConceptMode(false, 'default');
                        setTopic(pendingDetour.topic);
                        setLevel(pendingDetour.level);
                        setStreak(0);
                        setHistory([]);
                        fetchQuestion(pendingDetour.topic, pendingDetour.level, lang, true, { hideConcept: true });
                        setPendingDetour(null);
                    }
                }}
            />

            <Suspense fallback={null}>
                <IsolatedTracker />
            </Suspense>
        </div>
        </PreferencesContext.Provider>
    );
}

export default App;