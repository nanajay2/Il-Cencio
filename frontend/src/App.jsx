import { useState, useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { HouseSwitcherModal } from './components/HouseSwitcherModal.jsx';
import { RevealModal }        from './components/RevealModal.jsx';
import { RecalculateModal }   from './components/RecalculateModal.jsx';
import { CatMascot }          from './components/CatMascot.jsx';
import { Toast, useToast }    from './components/Toast.jsx';
import { LoadingScreen }      from './components/LoadingScreen.jsx';
import { UpgradeNoticeScreen } from './components/UpgradeNoticeScreen.jsx';
import { LoginScreen }        from './components/LoginScreen.jsx';
import { ChooseHouseScreen }  from './components/ChooseHouseScreen.jsx';
import { JoinHouseScreen }    from './components/JoinHouseScreen.jsx';
import { CreateHouseScreen }  from './components/CreateHouseScreen.jsx';
import { BottomBar }          from './components/BottomBar.jsx';
import { TodayScreen }        from './components/TodayScreen.jsx';
import { CalendarScreen }     from './components/CalendarScreen.jsx';
import { HouseScreen }        from './components/HouseScreen.jsx';
import { RulesScreen }        from './components/RulesScreen.jsx';
import { AbsencesScreen }     from './components/AbsencesScreen.jsx';
import { SwapsScreen }        from './components/SwapsScreen.jsx';
import { RoomsScreen }        from './components/RoomsScreen.jsx';
import { CoinquiliniScreen }  from './components/CoinquiliniScreen.jsx';
import { RotationScreen }     from './components/RotationScreen.jsx';
import { InstallGate }        from './components/InstallGate.jsx';
import { Snowfall }           from './components/Snowfall.jsx';
import { useWeeks }           from './hooks/useWeeks.js';
import { useAbsences }        from './hooks/useAbsences.js';
import { useHouse }           from './hooks/useHouse.js';
import { useSwaps }           from './hooks/useSwaps.js';
import { usePush }            from './hooks/usePush.js';
import { useSeasonalTheme }   from './hooks/useSeasonalTheme.js';
import { ThemeContext }       from './lib/theme.js';
import { api }                from './api.js';
import { supabase }           from './lib/supabase.js';
import { isCurW, todayStr }   from './constants.js';
import { findTurnoForDate }   from './lib/calendarBuckets.js';
import { isStandalone }       from './lib/platform.js';

// In sviluppo (npm run dev) l'app resta usabile da browser normale per
// comodita'; in produzione (build) e' obbligatorio averla installata.
const BYPASS_INSTALL_GATE = import.meta.env.DEV;

// Schede apribili da una notifica con ?tab= nell'url.
const NOTIFICATION_TABS = ['oggi', 'calendario', 'assenze', 'casa'];

// Unico dato persistito lato client: quale casa era attiva l'ultima
// volta. Tutto il resto (identità, elenco case) viene dalla sessione
// Supabase + da GET /houses/mine, mai da una cache locale non
// verificata — un'identità, N case, nessun re-login per passare da
// una all'altra (US-02.5).
function loadActiveHouseId() {
  return localStorage.getItem('activeHouseId') || null;
}
function saveActiveHouseId(id) {
  if (id) localStorage.setItem('activeHouseId', id);
  else localStorage.removeItem('activeHouseId');
}

// US-05.2 — chi ha usato l'app prima di FEAT-01/02 ha ancora in
// localStorage la vecchia sessione PIN-based (userId numerico, mai
// più scritta da questo codice). La sua presenza, senza sessione
// Supabase attiva, e' il segnale per mostrare l'avviso di rollout
// invece della welcome normale.
const LEGACY_KEYS = ['houseId', 'houseName', 'userId', 'userName', 'isAdmin', 'accounts'];
function hasLegacySession() {
  return !!localStorage.getItem('userId');
}
function clearLegacySession() {
  LEGACY_KEYS.forEach(k => localStorage.removeItem(k));
}

// US-06.4 — un link d'invito (/join/:token) può arrivare mentre l'app
// non è ancora installata: InstallGate blocca lo schermo prima che si
// possa fare qualunque altra cosa. Il token va salvato PRIMA di quel
// blocco (qui, sincrono, nell'initializer di useState — gira nello
// stesso render, prima di qualunque return condizionale) così dopo
// installazione e riapertura da home screen il flusso di join riprende.
function capturePendingInviteToken() {
  const m = window.location.pathname.match(/^\/join\/([^/]+)$/);
  if (m) {
    localStorage.setItem('pendingInviteToken', m[1]);
    window.history.replaceState({}, '', '/');
    return m[1];
  }
  return localStorage.getItem('pendingInviteToken');
}

export default function App() {
  // view: 'loading' | 'auth' | 'choose-house' | 'join-house' | 'create-house' | 'app'
  const seasonalTheme = useSeasonalTheme();
  const [view, setView] = useState('loading');
  const [authSession, setAuthSession] = useState(undefined); // undefined = non ancora controllata
  const [loadError, setLoadError] = useState(null);
  const [legacyNotice, setLegacyNotice] = useState(hasLegacySession);
  const [houses,        setHouses]        = useState([]); // da GET /houses/mine
  const [activeHouseId, setActiveHouseId] = useState(loadActiveHouseId());
  const [addingHouse,   setAddingHouse]   = useState(false); // true quando si aggiunge una casa dallo switcher (non primo accesso)
  const [pendingInviteToken, setPendingInviteToken] = useState(() => capturePendingInviteToken());

  const [showSwitcher, setShowSwitcher] = useState(false);
  const [tab, setTab] = useState('oggi'); // 'oggi' | 'calendario' | 'scambi' | 'assenze' | 'casa'
  const [subPage, setSubPage] = useState(null); // 'stanze' | 'coinquilini' | 'regole' | 'rotazione' | null
  const tabRef = useRef('oggi');
  const [showReveal, setShowReveal] = useState(false);
  const [recalcVariant, setRecalcVariant] = useState(null); // 'next' | 'absence' | 'confirm' | null
  const recalcResolver = useRef(null);
  const suppressRevealRef = useRef(false);
  const [weekAnchorDay, setWeekAnchorDay] = useState(todayStr());
  const [anchorHasNoTurn, setAnchorHasNoTurn] = useState(false);

  const { toast, show: showToast } = useToast();
  const weeksHook    = useWeeks();
  const absencesHook = useAbsences();
  const houseHook    = useHouse();
  const swapsHook    = useSwaps();
  const pushHook     = usePush();

  const session = houses.find(h => h.houseId === activeHouseId) ?? null;
  const houseId = session?.houseId ?? null;
  const userId  = session?.userId ?? null;

  // Navigazione tra i tab legata alla cronologia, così il tasto indietro di
  // Android torna a Oggi invece di chiudere l'app. `depth` è quanti passi
  // indietro servono per tornare a Oggi: 0 Oggi, 1 un tab, 2 una sotto-pagina.
  function applyNav(nextTab, nextSub = null) {
    tabRef.current = nextTab;
    setTab(nextTab);
    setSubPage(nextSub);
    window.scrollTo(0, 0);
  }

  function resetNav() {
    window.history.replaceState({ tab: 'oggi', sub: null, depth: 0 }, '');
    applyNav('oggi');
  }

  useEffect(() => {
    window.history.replaceState({ tab: 'oggi', sub: null, depth: 0 }, '');
    function onPop(e) { applyNav(e.state?.tab ?? 'oggi', e.state?.sub ?? null); }
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function goToTab(next) {
    const current = tabRef.current;
    if (next === current) { window.scrollTo(0, 0); return; }
    const depth = window.history.state?.depth ?? 0;
    if (next === 'oggi') { window.history.go(-depth); return; }
    if (depth === 0) window.history.pushState({ tab: next, sub: null, depth: 1 }, '');
    else window.history.replaceState({ tab: next, sub: null, depth }, '');
    applyNav(next);
  }

  function openSubPage(sub) {
    const depth = window.history.state?.depth ?? 0;
    window.history.pushState({ tab: tabRef.current, sub, depth: depth + 1 }, '');
    setSubPage(sub);
  }

  function closeSubPage() {
    window.history.back();
  }

  // Ascolta lo stato di autenticazione Supabase: parte con la sessione
  // corrente (se c'e' gia', da localStorage gestito dall'SDK) e reagisce
  // a login/logout/refresh token per tutta la vita dell'app.
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      setAuthSession(sess);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // Identità corrente: cambia solo con login/logout, non a ogni refresh del
  // token, così il rinnovo della sessione non riporta al caricamento.
  const authUserId = authSession === undefined ? undefined : (authSession?.user?.id ?? null);
  const authUserIdRef = useRef(authUserId);
  authUserIdRef.current = authUserId;

  // Carica l'elenco case dell'identità e decide dove atterrare.
  function loadHouses() {
    const requestedFor = authUserIdRef.current;
    setLoadError(null);
    setView('loading');
    api.myHouses()
      .then(list => {
        if (authUserIdRef.current !== requestedFor) return;
        setHouses(list);
        if (pendingInviteToken) {
          setAddingHouse(list.length > 0);
          setView('join-house');
          return;
        }
        if (list.length === 0) {
          setView('choose-house');
          return;
        }
        const stillValid = list.some(h => h.houseId === activeHouseId);
        const next = stillValid ? activeHouseId : list[0].houseId;
        if (next !== activeHouseId) { setActiveHouseId(next); saveActiveHouseId(next); }
        setView('app');
      })
      .catch(e => {
        if (authUserIdRef.current === requestedFor) setLoadError(e.message);
      });
  }

  useEffect(() => {
    if (authUserId === undefined) return; // ancora in controllo
    if (!authUserId) {
      setHouses([]);
      setLoadError(null);
      setView('auth');
      return;
    }
    loadHouses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUserId]);

  // When houseId is known, load house data
  useEffect(() => {
    if (!houseId) return;
    houseHook.load(houseId).catch(() => {});
    weeksHook.load(houseId).catch(e => showToast(e.message, 'error'));
    absencesHook.load(houseId).catch(e => showToast(e.message, 'error'));
    swapsHook.load(houseId).catch(e => showToast(e.message, 'error'));
  }, [houseId]);

  // Chiede il permesso di notifica appena l'utente entra, ma solo la prima
  // volta in assoluto per lui in questo browser (permesso mai deciso prima
  // e mai richiesto automaticamente prima): dopo puo' sempre riattivarle
  // a mano da Impostazioni, non lo richiediamo piu' in automatico.
  useEffect(() => {
    if (!houseId || !userId) return;
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
    if (Notification.permission !== 'default') return;
    const key = `push_auto_prompted_${userId}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
    pushHook.subscribe(houseId).catch(() => {});
  }, [houseId, userId]);

  // Trigger reveal when current week changes and user is chosen
  useEffect(() => {
    if (!weeksHook.currentWeek || !userId) return;
    if (suppressRevealRef.current) { suppressRevealRef.current = false; return; }
    if (!isCurW(weeksHook.currentWeek)) return;
    const key = `revealed_${weeksHook.currentWeek.id}_${userId}`;
    if (!localStorage.getItem(key)) setShowReveal(true);
  }, [weeksHook.currentWeek?.id, userId]);

  // Ricarica i dati quando l'app torna in primo piano (es. tocco su una
  // notifica push che mette a fuoco una tab gia' aperta invece di
  // ricaricare la pagina): altrimenti richieste di scambio, assenze e
  // turni creati da altri coinquilini restano invisibili finche' non si
  // ricarica manualmente.
  useEffect(() => {
    if (!houseId) return;
    function onVisible() {
      if (document.visibilityState !== 'visible') return;
      weeksHook.load(houseId).catch(() => {});
      absencesHook.load(houseId).catch(() => {});
      swapsHook.load(houseId).catch(() => {});
    }
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [houseId]);

  // Deep link da una notifica di scambio turno: apre direttamente la
  // schermata scambi, sia quando l'app viene aperta da zero (?swap= nella
  // URL) sia quando il service worker mette a fuoco una tab gia' aperta
  // (messaggio push-open-swap).
  useEffect(() => {
    if (!houseId) return;
    const swapParam = new URLSearchParams(window.location.search).get('swap');
    if (swapParam) {
      window.history.replaceState(window.history.state, '', window.location.pathname);
      goToTab('scambi');
      swapsHook.load(houseId).catch(() => {});
    }
  }, [houseId]);

  // Deep link generico da notifica (?tab=assenze), all'apertura o con l'app
  // già aperta (messaggio push-open-tab dal service worker).
  useEffect(() => {
    if (!houseId) return;
    const tabParam = new URLSearchParams(window.location.search).get('tab');
    if (NOTIFICATION_TABS.includes(tabParam)) {
      window.history.replaceState(window.history.state, '', window.location.pathname);
      goToTab(tabParam);
    }
    function onOpenTab(e) {
      if (!NOTIFICATION_TABS.includes(e.detail?.tab)) return;
      setSubPage(null);
      goToTab(e.detail.tab);
    }
    window.addEventListener('push-open-tab', onOpenTab);
    return () => window.removeEventListener('push-open-tab', onOpenTab);
  }, [houseId]);

  useEffect(() => {
    if (!houseId) return;
    function onOpenSwap() {
      setSubPage(null);
      goToTab('scambi');
      swapsHook.load(houseId).catch(() => {});
    }
    function onSwapsUpdated() {
      swapsHook.load(houseId).catch(() => {});
      weeksHook.load(houseId).catch(() => {});
    }
    window.addEventListener('push-open-swap', onOpenSwap);
    window.addEventListener('swaps-updated', onSwapsUpdated);
    return () => {
      window.removeEventListener('push-open-swap', onOpenSwap);
      window.removeEventListener('swaps-updated', onSwapsUpdated);
    };
  }, [houseId]);

  // Rilegge le case dal server e attiva quella indicata (o la prima
  // disponibile). Usata dopo /claim o dopo la creazione di una casa.
  async function refreshHouses(preferHouseId) {
    const list = await api.myHouses();
    setHouses(list);
    const target = preferHouseId && list.some(h => h.houseId === preferHouseId)
      ? preferHouseId
      : (list.find(h => h.houseId === activeHouseId)?.houseId ?? list[0]?.houseId ?? null);
    setActiveHouseId(target);
    saveActiveHouseId(target);
    return list;
  }

  function handleJoinSuccess(membership) {
    localStorage.removeItem('pendingInviteToken');
    setPendingInviteToken(null);
    refreshHouses(membership.houseId).then(() => {
      setAddingHouse(false);
      setView('app');
    });
  }

  // Link d'invito aperto da chi è già nella casa: si va direttamente lì.
  function handleAlreadyMember(houseIdFromInvite) {
    localStorage.removeItem('pendingInviteToken');
    setPendingInviteToken(null);
    setActiveHouseId(houseIdFromInvite);
    saveActiveHouseId(houseIdFromInvite);
    setAddingHouse(false);
    setView('app');
    showToast('Fai già parte di questa casa');
  }

  function handleCreateSuccess(created) {
    refreshHouses(created.houseId).then(() => {
      setAddingHouse(false);
      setView('app');
    });
  }

  function switchAccount(house) {
    setActiveHouseId(house.houseId);
    saveActiveHouseId(house.houseId);
    setShowSwitcher(false);
    setView('app');
  }

  function startAddHouse(target) {
    setShowSwitcher(false);
    setAddingHouse(true);
    setView(target); // 'join-house' | 'create-house'
  }

  function cancelAddHouse() {
    setAddingHouse(false);
    setView('app');
  }

  // Esce dall'identità Supabase (unica sessione, condivisa da tutte le
  // case): non esiste più un "logout di una sola casa" separato dalle
  // altre, perché non c'è più nulla da cachare per-casa lato client.
  function logout() {
    saveActiveHouseId(null);
    resetNav();
    supabase.auth.signOut();
  }

  // Chiede all'utente se la modifica vale dal turno successivo o se ricalcolare
  // anche il turno in corso. Risolve 'next', 'now' oppure null (annullato).
  function askRecalculate(variant) {
    // Senza stanze non esistono turni: non c'è niente da ricalcolare o perdere.
    if (houseHook.house?.rooms?.length === 0) {
      return Promise.resolve(variant === 'confirm' ? 'now' : 'next');
    }
    return new Promise(resolve => {
      recalcResolver.current = resolve;
      setRecalcVariant(variant);
    });
  }

  function answerRecalculate(choice) {
    setRecalcVariant(null);
    recalcResolver.current?.(choice);
    recalcResolver.current = null;
  }

  // Vero se l'intervallo [from, to] tocca il turno in corso.
  function touchesCurrentTurn(from, to) {
    const cw = weeksHook.currentWeek;
    return !!cw && from <= cw.end && to >= cw.start;
  }

  async function handleLeaveHouse() {
    if (!window.confirm('Sei sicuro di voler abbandonare questa casa? Non potrai più accedere senza un nuovo invito. Il turno in corso verrà ricalcolato.')) return;
    try {
      await api.leaveHouse(houseId);
      resetNav();
      const list = await api.myHouses();
      setHouses(list);
      const next = list[0]?.houseId ?? null;
      setActiveHouseId(next);
      saveActiveHouseId(next);
      setView(next ? 'app' : 'choose-house');
    } catch (e) { showToast(e.message, 'error'); }
  }

  async function refresh() {
    if (!houseId) return;
    try {
      await Promise.all([
        houseHook.load(houseId),
        weeksHook.load(houseId),
        absencesHook.load(houseId),
      ]);
      showToast('Aggiornato', 'success');
    } catch (e) { showToast(e.message, 'error'); }
  }

  async function handleToggle(weekId, uid, roomId) {
    try { await weeksHook.toggleDone(houseId, weekId, uid, roomId); }
    catch (e) { showToast(e.message, 'error'); }
  }

  // weeksHook.load va sempre eseguito, anche se addAbsence/updateAbsence/
  // removeAbsence lancia: il backend può aver comunque salvato la scrittura
  // primaria e fallito solo sull'invalidazione best-effort delle settimane
  // (vedi backend/routes/absences.js), nel qual caso i turni vanno comunque
  // ricaricati invece di restare bloccati sullo stato vecchio in UI.
  async function handleAddAbsence(uid, from, to) {
    const scope = touchesCurrentTurn(from, to) ? await askRecalculate('absence') : 'next';
    try {
      await absencesHook.addAbsence(houseId, uid, from, to, scope);
      const name = houseHook.house?.users?.find(u => u.id === uid)?.name ?? 'Utente';
      showToast(`Assenza di ${name} aggiunta`, 'success');
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      weeksHook.load(houseId).catch(() => {});
    }
  }

  async function handleUpdateAbsence(id, uid, from, to) {
    const old = absencesHook.absences.find(a => a.id === id);
    const touches = touchesCurrentTurn(from, to) || (old && touchesCurrentTurn(old.from, old.to));
    const scope = touches ? await askRecalculate('absence') : 'next';
    try {
      await absencesHook.updateAbsence(houseId, id, uid, from, to, scope);
      showToast('Assenza aggiornata', 'success');
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      weeksHook.load(houseId).catch(() => {});
    }
  }

  async function handleRemoveAbsence(id) {
    const old = absencesHook.absences.find(a => a.id === id);
    const scope = old && touchesCurrentTurn(old.from, old.to) ? await askRecalculate('absence') : 'next';
    try {
      await absencesHook.removeAbsence(houseId, id, scope);
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      weeksHook.load(houseId).catch(() => {});
    }
  }

  async function handleProposeSwap(weekId, fromUserId, fromRoomId, toUserId, toRoomId) {
    try {
      await swapsHook.proposeSwap(houseId, weekId, fromRoomId, toUserId, toRoomId);
      showToast('Richiesta di scambio inviata', 'success');
    } catch (e) { showToast(e.message, 'error'); }
  }

  async function handleAcceptSwap(swapId) {
    try {
      await swapsHook.acceptSwap(houseId, swapId);
      await weeksHook.load(houseId);
      showToast('Scambio accettato', 'success');
    } catch (e) { showToast(e.message, 'error'); }
  }

  async function handleDeclineSwap(swapId) {
    try { await swapsHook.declineSwap(houseId, swapId); }
    catch (e) { showToast(e.message, 'error'); }
  }

  function jumpToDay(dateStr) {
    const turno = findTurnoForDate(weeksHook.weeks, dateStr);
    if (!turno) { showToast('Nessun turno disponibile per questo giorno'); return; }
    weeksHook.goToId(turno.id);
    setWeekAnchorDay(dateStr);
    goToTab('oggi');
  }

  function syncCardToWeekAnchor(dateStr) {
    const turno = findTurnoForDate(weeksHook.weeks, dateStr);
    setAnchorHasNoTurn(!turno);
    if (turno) weeksHook.goToId(turno.id);
  }

  // Mostra l'errore delle azioni dei sotto-schermi e lo rilancia, così il modulo
  // non si svuota come se il salvataggio fosse andato a buon fine.
  function guarded(action) {
    return async (...args) => {
      try {
        return await action(...args);
      } catch (e) {
        showToast(e.message, 'error');
        throw e;
      }
    };
  }

  // ---- Routing ----
  if (!BYPASS_INSTALL_GATE && !isStandalone()) return <InstallGate />;

  if (authSession === undefined || view === 'loading') return (
    <LoadingScreen error={loadError} onRetry={loadHouses} onLogout={() => supabase.auth.signOut()} />
  );

  if (view === 'auth') return legacyNotice
    ? <UpgradeNoticeScreen onContinue={() => { clearLegacySession(); setLegacyNotice(false); }} />
    : <LoginScreen />;
  if (view === 'choose-house') return (
    <ChooseHouseScreen
      onJoin={() => setView('join-house')}
      onCreate={() => setView('create-house')}
      onBack={addingHouse ? cancelAddHouse : undefined}
      onLogout={addingHouse ? undefined : () => supabase.auth.signOut()}
    />
  );
  if (view === 'join-house')   return (
    <JoinHouseScreen
      onSuccess={handleJoinSuccess}
      initialToken={pendingInviteToken}
      houses={houses}
      onAlreadyMember={handleAlreadyMember}
      onBack={() => {
        localStorage.removeItem('pendingInviteToken');
        setPendingInviteToken(null);
        addingHouse ? cancelAddHouse() : setView('choose-house');
      }}
    />
  );
  if (view === 'create-house') return (
    <CreateHouseScreen
      onSuccess={handleCreateSuccess}
      onBack={addingHouse ? cancelAddHouse : () => setView('choose-house')}
    />
  );

  // ---- Main app ----
  if (!session) return (
    <div className="min-h-screen bg-cream flex items-center justify-center">
      <Loader2 size={32} className="animate-spin text-brown" />
    </div>
  );

  const { currentWeek, weeks, loading } = weeksHook;
  const house = houseHook.house;

  const pendingSwaps = swapsHook.swaps.filter(s => s.toUserId === userId && s.status === 'pending').length;

  return (
    <ThemeContext.Provider value={{ xmas: seasonalTheme.xmas, dark: seasonalTheme.dark }}>
      {seasonalTheme.xmas && <Snowfall />}
      <main
        className="relative z-[1] px-5 flex flex-col gap-4"
        style={{
          paddingTop: 'calc(env(safe-area-inset-top) + 1rem)',
          paddingBottom: 'calc(env(safe-area-inset-bottom) + 6.5rem)',
        }}
      >
        {tab === 'oggi' && (
          <TodayScreen
            session={session}
            house={house}
            week={currentWeek}
            weeks={weeks}
            loading={loading}
            loadError={weeksHook.error}
            weekWithoutTurn={anchorHasNoTurn && !weeksHook.navLoading}
            onRetry={() => weeksHook.load(houseId)}
            userId={userId}
            isAbsent={absencesHook.isAbsent}
            notificationsOff={pushHook.status === 'inactive'}
            onOpenSwitcher={() => setShowSwitcher(true)}
            onOpenSettings={() => goToTab('casa')}
            onAddRooms={() => openSubPage('stanze')}
            onToggle={handleToggle}
            weekViewProps={{
              weeks,
              users: house?.users ?? [],
              userId,
              houseId,
              ensureThrough: weeksHook.ensureThrough,
              navLoading: weeksHook.navLoading,
              navError: weeksHook.error,
              onJumpToDay: jumpToDay,
              onToday: () => { weeksHook.goToCurrent(); setWeekAnchorDay(todayStr()); },
              anchorDay: weekAnchorDay,
              onAnchorChange: syncCardToWeekAnchor,
              onScrollNavigate: () => { suppressRevealRef.current = true; },
            }}
          />
        )}

        {tab === 'calendario' && (
          <CalendarScreen
            weeks={weeks}
            users={house?.users ?? []}
            rooms={house?.rooms ?? []}
            userId={userId}
            houseId={houseId}
            ensureThrough={weeksHook.ensureThrough}
            navLoading={weeksHook.navLoading}
            navError={weeksHook.error}
            isAbsent={absencesHook.isAbsent}
            onOpenTurn={jumpToDay}
          />
        )}

        {tab === 'scambi' && house && (
          <SwapsScreen
            house={house}
            userId={userId}
            weeks={weeks}
            currentWeek={currentWeek}
            swaps={swapsHook.swaps}
            onPropose={handleProposeSwap}
            onAccept={handleAcceptSwap}
            onDecline={handleDeclineSwap}
          />
        )}

        {tab === 'assenze' && house && (
          <AbsencesScreen
            house={house}
            currentUserId={userId}
            absences={absencesHook.absences}
            onAdd={handleAddAbsence}
            onUpdate={handleUpdateAbsence}
            onRemove={handleRemoveAbsence}
          />
        )}

        {tab === 'casa' && (
          <HouseScreen
            session={session}
            house={house}
            houseId={houseId}
            onOpenSwitcher={() => setShowSwitcher(true)}
            onOpenSub={openSubPage}
            onLogout={logout}
            onLeaveHouse={handleLeaveHouse}
          />
        )}

        {tab !== 'oggi' && tab !== 'calendario' && tab !== 'casa' && !house && (
          <div className="flex justify-center py-16 text-ink-2">
            <Loader2 size={32} className="animate-spin" aria-label="Caricamento" />
          </div>
        )}
      </main>

      <BottomBar
        active={tab}
        pendingSwaps={pendingSwaps}
        onChange={next => {
          if (next === 'scambi') swapsHook.load(houseId).catch(() => {});
          goToTab(next);
        }}
      />

      {showSwitcher && (
        <HouseSwitcherModal
          houses={houses}
          activeHouseId={activeHouseId}
          onSelect={switchAccount}
          onAddExisting={() => startAddHouse('join-house')}
          onAddNew={() => startAddHouse('create-house')}
          onClose={() => setShowSwitcher(false)}
        />
      )}

      {showReveal && (
        <RevealModal
          week={currentWeek}
          userId={userId}
          onDismiss={() => setShowReveal(false)}
        />
      )}

      {subPage === 'regole' && house && (
        <RulesScreen
          house={house}
          isAdmin={session.isAdmin}
          onClose={closeSubPage}
          onAddRule={guarded(async (type, config) => {
            const scope = await askRecalculate('next');
            await houseHook.addRule(houseId, type, config, scope);
            await weeksHook.load(houseId);
          })}
          onEditRule={guarded(async (ruleId, type, config) => {
            const scope = await askRecalculate('next');
            await houseHook.editRule(houseId, ruleId, type, config, scope);
            await weeksHook.load(houseId);
          })}
          onRemoveRule={guarded(async (ruleId) => {
            const scope = await askRecalculate('next');
            await houseHook.removeRule(houseId, ruleId, scope);
            await weeksHook.load(houseId);
          })}
        />
      )}

      {subPage === 'stanze' && house && (
        <RoomsScreen
          house={house}
          onAddRoom={guarded(async (data) => {
            const scope = await askRecalculate('next');
            await houseHook.addRoom(houseId, data, scope);
            await weeksHook.load(houseId);
            showToast('Stanza aggiunta', 'success');
          })}
          onEditRoom={guarded(async (roomId, data) => {
            await houseHook.editRoom(houseId, roomId, data);
            await weeksHook.load(houseId);
            showToast('Stanza aggiornata', 'success');
          })}
          onRemoveRoom={guarded(async (roomId) => {
            if (!(await askRecalculate('confirm'))) return;
            await houseHook.removeRoom(houseId, roomId);
            await weeksHook.load(houseId);
          })}
          onClose={closeSubPage}
        />
      )}

      {subPage === 'coinquilini' && house && session.isAdmin && (
        <CoinquiliniScreen
          house={house}
          onAddUser={guarded(async (name) => {
            const scope = await askRecalculate('next');
            await houseHook.addUser(houseId, name, '', scope);
            await weeksHook.load(houseId);
            showToast(`${name} aggiunto`, 'success');
          })}
          onRemoveUser={guarded(async (uid) => {
            if (!(await askRecalculate('confirm'))) return;
            await houseHook.removeUser(houseId, uid);
            await weeksHook.load(houseId);
          })}
          onClose={closeSubPage}
        />
      )}

      {subPage === 'rotazione' && house && session.isAdmin && (
        <RotationScreen
          house={house}
          onUpdateRotation={guarded(async (rotationType, rotationDays) => {
            const scope = await askRecalculate('next');
            await houseHook.updateRotation(houseId, rotationType, rotationDays, scope);
            await weeksHook.load(houseId);
          })}
          onClose={closeSubPage}
        />
      )}

      <RecalculateModal variant={recalcVariant} onChoose={answerRecalculate} />

      {/* <CatMascot weeks={weeks} userId={userId} /> */}
      <Toast toast={toast} />
    </ThemeContext.Provider>
  );
}
