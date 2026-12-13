import { useEffect, useMemo, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell, CalendarDays, CircleDollarSign, Glasses, Inbox, LayoutDashboard,
  Menu, MessageSquareText, Phone, Search, Stethoscope, TicketCheck,
  Timer, Users, X, BarChart3, BookOpen, Plus, ChevronDown, LogOut, Files, FileSignature, Sparkles
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { LiveModulePage, LiveOverview, TeamChat } from './components/LiveModules'
import AssistantDrawer from './components/AssistantDrawer'
import ReleaseHistory from './components/ReleaseHistory'
import { release } from './release'
import ESignaturesPage from './pages/ESignaturesPage'
import PublicSignPage from './pages/PublicSignPage'
import EmailBlastPage from './pages/EmailBlastPage'

type Lang = 'en' | 'es'
type NavItem = { key:string; path:string; icon:LucideIcon; group:'core'|'communications'|'operations'|'help' }
type SearchHit = { table:string; route:string; title:string; meta:string }
type OrgOption = { id:string; name:string; role:string }

const nav:NavItem[] = [
  {key:'overview',path:'/',icon:LayoutDashboard,group:'core'},
  {key:'schedule',path:'/schedule',icon:CalendarDays,group:'core'},
  {key:'patients',path:'/patients',icon:Users,group:'core'},
  {key:'clinical',path:'/clinical',icon:Stethoscope,group:'core'},
  {key:'optical',path:'/optical',icon:Glasses,group:'core'},
  {key:'inbox',path:'/inbox',icon:Inbox,group:'communications'},
  {key:'emailBlast',path:'/email-blast',icon:Inbox,group:'communications'},
  {key:'phone',path:'/phone',icon:Phone,group:'communications'},
  {key:'teamChat',path:'/team-chat',icon:MessageSquareText,group:'communications'},
  {key:'timeclock',path:'/timeclock',icon:Timer,group:'operations'},
  {key:'billing',path:'/billing',icon:CircleDollarSign,group:'operations'},
  {key:'documents',path:'/documents',icon:Files,group:'operations'},
  {key:'eSign',path:'/esign',icon:FileSignature,group:'operations'},
  {key:'reports',path:'/reports',icon:BarChart3,group:'operations'},
  {key:'manual',path:'/manual',icon:BookOpen,group:'help'},
  {key:'support',path:'/support',icon:TicketCheck,group:'help'},
]

const navGroups:{key:NavItem['group'];en:string;es:string}[]=[
  {key:'core',en:'Practice',es:'Consultorio'},
  {key:'communications',en:'Communications',es:'Comunicaciones'},
  {key:'operations',en:'Operations',es:'Operaciones'},
  {key:'help',en:'Help',es:'Ayuda'}
]

const labels:Record<Lang,Record<string,string>> = {
  en:{overview:'Dashboard',schedule:'Appointments',patients:'Patients',clinical:'Clinical',optical:'Optical Orders',inbox:'Communications',emailBlast:'Email Blast',phone:'Phone',teamChat:'Team Chat',timeclock:'Timeclock',billing:'Billing & Reports',documents:'Documents',eSign:'E-Signatures',reports:'Reports',manual:'Manual',support:'Support',practice:'PRACTICE',yourPractice:'Your practice',needHelp:'Need help?',contactSupport:'Contact RomyLabs support',search:'Search patients, calls, orders, messages...',call:'Call',newPatient:'New patient'},
  es:{overview:'Panel',schedule:'Citas',patients:'Pacientes',clinical:'Clínica',optical:'Órdenes ópticas',inbox:'Comunicaciones',emailBlast:'Envío masivo',phone:'Teléfono',teamChat:'Chat del equipo',timeclock:'Reloj',billing:'Facturación e informes',documents:'Documentos',eSign:'Firmas electrónicas',reports:'Reportes',manual:'Manual',support:'Soporte',practice:'CONSULTORIO',yourPractice:'Tu consultorio',needHelp:'¿Necesitas ayuda?',contactSupport:'Contactar soporte de RomyLabs',search:'Buscar pacientes, llamadas, órdenes, mensajes...',call:'Llamar',newPatient:'Nuevo paciente'}
}

const moduleCopy:Record<Lang,Record<string,[string,string]>> = {
  en:{
    '/schedule':['Schedule','Appointments, provider schedules, booking, availability, and practice coordination.'],
    '/patients':['Patients','Patient profiles, contact information, intake, history, and practice relationships.'],
    '/clinical':['Clinical','Clinical records and provider workflows with tenant-secured access.'],
    '/optical':['Optical','Inventory, optical orders, frames, lenses, and fulfillment workflows.'],
    '/inbox':['Inbox','Unified practice email and SMS conversations.'],
    '/phone':['Phone','Browser calls, call history, and outbound fax workflows.'],
    '/team-chat':['Team Chat','Internal channels, private conversations and staff coordination.'],
    '/timeclock':['Timeclock','Employee clock-in, clock-out, time entries and workforce operations.'],
    '/billing':['Billing','Insurance, invoices, payments, balances and revenue-cycle workflows.'],
    '/documents':['Documents','Private practice documents, patient files, clinical attachments, and secure storage.'],
    '/reports':['Reports','Practice operations, patient flow, revenue and team reporting.'],
    '/manual':['Manual','Oculivo help center, product manual and workflow guidance.'],
    '/support':['Support','Support tickets routed into the RomyLabs Admin Portal.'],
  },
  es:{
    '/schedule':['Agenda','Citas, horarios de proveedores, reservas, disponibilidad y coordinación del consultorio.'],
    '/patients':['Pacientes','Perfiles de pacientes, contacto, admisión, historial y relaciones del consultorio.'],
    '/clinical':['Clínica','Registros clínicos y flujos de proveedores con acceso seguro por consultorio.'],
    '/optical':['Óptica','Inventario, órdenes ópticas, monturas, lentes y flujos de entrega.'],
    '/inbox':['Bandeja','Correo y SMS del consultorio en un solo lugar.'],
    '/phone':['Teléfono','Llamadas desde el navegador, historial y envío de fax.'],
    '/team-chat':['Chat del equipo','Canales internos, conversaciones privadas y coordinación del personal.'],
    '/timeclock':['Reloj','Entrada, salida, registros de tiempo y operaciones del personal.'],
    '/billing':['Facturación','Seguros, facturas, pagos, saldos y ciclo de ingresos.'],
    '/documents':['Documentos','Documentos privados, archivos de pacientes, adjuntos clínicos y almacenamiento seguro.'],
    '/reports':['Reportes','Operaciones del consultorio, flujo de pacientes, ingresos y equipo.'],
    '/manual':['Manual','Centro de ayuda de Oculivo, manual del producto y guía de flujos.'],
    '/support':['Soporte','Tickets de soporte enviados al portal administrativo de RomyLabs.'],
  }
}

function Brand(){
  return <div className="oculivo-logo-image" aria-label="Oculivo"><img src="/oculivo-website-logo.png" alt="Oculivo"/></div>
}

function Login(){
  const [lang,setLang]=useState<Lang>(()=>(localStorage.getItem('oculivo-lang')==='es'?'es':'en'))
  const [email,setEmail]=useState('')
  const [password,setPassword]=useState('')
  const [error,setError]=useState('')
  const [loading,setLoading]=useState(false)
  const navigate=useNavigate()
  useEffect(()=>{localStorage.setItem('oculivo-lang',lang);document.documentElement.lang=lang},[lang])

  async function signIn(e:React.FormEvent){
    e.preventDefault(); setError(''); setLoading(true)
    const {error}=await supabase.auth.signInWithPassword({email,password})
    setLoading(false)
    if(error){setError(error.message);return}
    navigate('/')
  }

  async function reset(){
    if(!email){setError(lang==='es'?'Primero ingresa tu correo electrónico.':'Enter your email address first.');return}
    setError('')
    const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:'https://app.oculivo.com/reset-password'})
    setError(error ? error.message : (lang==='es'?'Correo de restablecimiento enviado.':'Password reset email sent.'))
  }

  return <main className="auth-page">
    <section className="auth-brand"><div className="auth-brand-inner"><Brand/><span className="eyebrow">RomyLabs Core Connect</span><h1>{lang==='es'?'Operaciones modernas para el cuidado de la vista, conectadas.':'Modern eye care operations, connected.'}</h1><p>{lang==='es'?'Agenda, pacientes, flujos clínicos, óptica, facturación, comunicaciones, documentos y operaciones del personal en un solo espacio.':'Scheduling, patients, clinical workflows, optical, billing, communications, documents, and staff operations in one workspace.'}</p></div></section>
    <section className="auth-form-wrap"><form className="auth-card" onSubmit={signIn}><div className="auth-login-lang"><button type="button" className={lang==='en'?'active':''} onClick={()=>setLang('en')}>EN</button><button type="button" className={lang==='es'?'active':''} onClick={()=>setLang('es')}>ES</button></div><div className="brand-mobile"><Brand/></div><h2>{lang==='es'?'Bienvenido de nuevo':'Welcome back'}</h2><p>{lang==='es'?'Inicia sesión en tu espacio de Oculivo.':'Sign in to your Oculivo workspace.'}</p><label>{lang==='es'?'Correo electrónico':'Email'}<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>{lang==='es'?'Contraseña':'Password'}<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>{error&&<div className="auth-note">{error}</div>}<button type="submit" className="primary-button" disabled={loading}>{loading?(lang==='es'?'Iniciando sesión…':'Signing in…'):(lang==='es'?'Iniciar sesión':'Sign in')}</button><button className="link-button" type="button" onClick={reset}>{lang==='es'?'¿Olvidaste tu contraseña?':'Forgot password?'}</button></form></section>
  </main>
}

function ResetPassword(){
  const [lang,setLang]=useState<Lang>(()=>(localStorage.getItem('oculivo-lang')==='es'?'es':'en'))
  const [password,setPassword]=useState('')
  const [message,setMessage]=useState('')
  useEffect(()=>{localStorage.setItem('oculivo-lang',lang);document.documentElement.lang=lang},[lang])
  async function submit(e:React.FormEvent){
    e.preventDefault()
    const {error}=await supabase.auth.updateUser({password})
    setMessage(error?error.message:(lang==='es'?'Contraseña actualizada. Ya puedes volver a Oculivo.':'Password updated. You can return to Oculivo.'))
  }
  return <main className="center-page"><form className="auth-card" onSubmit={submit}><div className="auth-login-lang"><button type="button" className={lang==='en'?'active':''} onClick={()=>setLang('en')}>EN</button><button type="button" className={lang==='es'?'active':''} onClick={()=>setLang('es')}>ES</button></div><h2>{lang==='es'?'Establecer nueva contraseña':'Set new password'}</h2><label>{lang==='es'?'Nueva contraseña':'New password'}<input type="password" minLength={12} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required/></label>{message&&<div className="auth-note">{message}</div>}<button type="submit" className="primary-button">{lang==='es'?'Actualizar contraseña':'Update password'}</button></form></main>
}

function safeText(v:unknown){return typeof v==='string'||typeof v==='number'?String(v):''}
function hitTitle(row:Record<string,unknown>){
  const first=safeText(row.first_name),last=safeText(row.last_name)
  if(first||last)return [first,last].filter(Boolean).join(' ')
  for(const k of ['name','title','subject','patient_name','body','description','status']){const v=safeText(row[k]);if(v)return v.slice(0,90)}
  return 'Oculivo record'
}
function hitMeta(row:Record<string,unknown>){
  const vals=['email','phone','status','created_at','scheduled_at'].map(k=>safeText(row[k])).filter(Boolean)
  return vals.slice(0,3).join(' · ')
}

function SearchOverlay({session,open,onClose,lang,role}:{session:Session;open:boolean;onClose:()=>void;lang:Lang;role:string}){
  const [query,setQuery]=useState('')
  const [hits,setHits]=useState<SearchHit[]>([])
  const [loading,setLoading]=useState(false)
  const [error,setError]=useState('')
  const navigate=useNavigate()

  useEffect(()=>{if(!open){setQuery('');setHits([]);setError('')}},[open])
  useEffect(()=>{
    let active=true
    if(!open||query.trim().length<2){setHits([]);setLoading(false);return}
    const handle=setTimeout(async()=>{
      setLoading(true);setError('')
      const memberships=await supabase.from('organization_memberships').select('organization_id,is_active').eq('user_id',session.user.id).eq('is_active',true)
      if(memberships.error||!memberships.data?.length){setError(memberships.error?.message||(lang==='es'?'No se encontró un consultorio activo.':'No active practice found.'));setLoading(false);return}
      const preferred=localStorage.getItem('oculivo-org-id')||''
      const allowed=(memberships.data||[]).map(m=>String(m.organization_id))
      const org=allowed.includes(preferred)?preferred:allowed[0]
      const q=query.trim().toLowerCase()
      const canSearchCommunications=canAccessPath('/inbox',role)
      const [patients,appointments,threads,optical,invoices,documents,support]=await Promise.all([
        supabase.from('patients').select('id,first_name,last_name,email,phone,status').eq('organization_id',org).limit(60),
        supabase.from('appointments').select('id,appointment_type,starts_at,status,room').eq('organization_id',org).limit(60),
        canSearchCommunications
          ? supabase.from('communication_threads').select('id,subject,phone_number,email_address,channel,status,last_message_at').eq('organization_id',org).limit(60)
          : Promise.resolve({data:[],error:null}),
        supabase.from('optical_orders').select('id,order_number,order_type,status').eq('organization_id',org).limit(60),
        supabase.from('invoices').select('id,invoice_number,status,patient_amount,amount_paid,created_at').eq('organization_id',org).limit(60),
        supabase.from('documents').select('id,file_name,document_type,created_at').eq('organization_id',org).limit(60),
        supabase.from('support_tickets').select('id,subject,category,priority,status,created_at').eq('organization_id',org).limit(60)
      ])
      if(!active)return
      const packs=[
        {table:'patients',route:'/patients',label:lang==='es'?'Pacientes':'Patients',result:patients},
        {table:'appointments',route:'/schedule',label:lang==='es'?'Agenda':'Schedule',result:appointments},
        {table:'communication_threads',route:'/inbox',label:lang==='es'?'Bandeja':'Inbox',result:threads},
        {table:'optical_orders',route:'/optical',label:lang==='es'?'Óptica':'Optical',result:optical},
        {table:'invoices',route:'/billing',label:lang==='es'?'Facturación':'Billing',result:invoices},
        {table:'documents',route:'/documents',label:lang==='es'?'Documentos':'Documents',result:documents},
        {table:'support_tickets',route:'/support',label:lang==='es'?'Soporte':'Support',result:support}
      ]
      const results=packs.filter(({route})=>canAccessPath(route,role)).map(({table,route,label,result})=>{
        if(result.error)return {error:result.error.message,hits:[] as SearchHit[]}
        const found=((result.data||[]) as Record<string,unknown>[]).filter(row=>JSON.stringify(row).toLowerCase().includes(q)).slice(0,8).map(row=>({table,route,title:hitTitle(row),meta:label+(hitMeta(row)?' · '+hitMeta(row):'')}))
        return {error:'',hits:found}
      })
      const bad=results.find(x=>x.error)
      if(bad?.error)setError(lang==='es'?'No se pudo completar la búsqueda.':'Search could not be completed.')
      setHits(results.flatMap(x=>x.hits).slice(0,30))
      setLoading(false)
    },250)
    return()=>{active=false;clearTimeout(handle)}
  },[query,open,session.user.id,role,lang])

  if(!open)return null
  return <div className="search-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onClose()}}><div className="search-modal"><div className="search-modal-head"><Search size={18}/><input autoFocus value={query} onChange={e=>setQuery(e.target.value)} placeholder={labels[lang].search}/><button onClick={onClose}><X size={18}/></button></div><div className="search-results">{loading?<div className="search-state">{lang==='es'?'Buscando…':'Searching…'}</div>:error?<div className="search-state error">{error}</div>:query.length<2?<div className="search-state">{lang==='es'?'Escribe al menos 2 caracteres.':'Type at least 2 characters.'}</div>:hits.length?hits.map((h,i)=><button key={h.table+i} onClick={()=>{navigate(h.route);onClose()}}><strong>{h.title}</strong><span>{h.meta}</span></button>):<div className="search-state">{lang==='es'?'No se encontraron resultados.':'No results found.'}</div>}</div></div></div>
}

function canAccessPath(path:string,role:string){
  if(path==='/clinical')return ['owner','admin','manager','provider'].includes(role)
  if(path==='/inbox'||path==='/email-blast'||path==='/phone'||path==='/esign')return ['owner','admin','manager','provider','staff'].includes(role)
  return true
}

function Shell({session}:{session:Session}){
  const [open,setOpen]=useState(false)
  const [searchOpen,setSearchOpen]=useState(false)
  const [assistantOpen,setAssistantOpen]=useState(false)
  const [chatOpen,setChatOpen]=useState(false)
  const [chatInitialized,setChatInitialized]=useState(false)
  const [releaseOpen,setReleaseOpen]=useState(false)
  const [orgMenuOpen,setOrgMenuOpen]=useState(false)
  const [orgs,setOrgs]=useState<OrgOption[]>([])
  const [orgReady,setOrgReady]=useState(false)
  const [orgError,setOrgError]=useState('')
  const [selectedOrgId,setSelectedOrgId]=useState(()=>localStorage.getItem('oculivo-org-id')||'')
  const [lang,setLang]=useState<Lang>(()=>(localStorage.getItem('oculivo-lang')==='es'?'es':'en'))
  const location=useLocation()
  const navigate=useNavigate()
  useEffect(()=>{setOpen(false);if(location.pathname==='/team-chat'){setChatOpen(false);setChatInitialized(false)}},[location.pathname])
  useEffect(()=>{
    let active=true
    setOrgReady(false);setOrgError('')
    ;(async()=>{
      try{
        const memberships=await supabase.from('organization_memberships').select('organization_id,role,is_active').eq('user_id',session.user.id).eq('is_active',true)
        if(!active)return
        if(memberships.error||!memberships.data?.length){
          setOrgError(memberships.error?.message||'No active practice membership was found.')
          setOrgReady(true);return
        }
        const ids=memberships.data.map(m=>String(m.organization_id))
        const organizations=await supabase.from('organizations').select('id,name').in('id',ids)
        if(!active)return
        if(organizations.error){setOrgError(organizations.error.message);setOrgReady(true);return}
        const byId=new Map((organizations.data||[]).map(o=>[String(o.id),String(o.name||'Practice')]))
        const next=memberships.data.map(m=>({id:String(m.organization_id),name:byId.get(String(m.organization_id))||'Practice',role:String(m.role||'member')}))
        setOrgs(next)
        const stored=localStorage.getItem('oculivo-org-id')||''
        const resolved=next.some(o=>o.id===stored)?stored:next[0]?.id||''
        if(resolved){
          setSelectedOrgId(resolved)
          if(stored!==resolved){
            localStorage.setItem('oculivo-org-id',resolved)
            window.dispatchEvent(new CustomEvent('oculivo-org-change',{detail:resolved}))
          }
        }
        setOrgReady(true)
      }catch(err){
        if(active){setOrgError(err instanceof Error?err.message:'Practice unavailable');setOrgReady(true)}
      }
    })()
    return()=>{active=false}
  },[session.user.id])
  useEffect(()=>{localStorage.setItem('oculivo-lang',lang);document.documentElement.lang=lang==='es'?'es':'en'},[lang])
  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setSearchOpen(true)}}
    window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)
  },[])
  const name=useMemo(()=>session.user.email?.split('@')[0]||'User',[session])
  const t=labels[lang]
  const selectedOrg=orgs.find(o=>o.id===selectedOrgId)||orgs[0]
  const currentNav=nav.find(item=>item.path===location.pathname)||nav[0]
  const currentLabel=t[currentNav.key]||t.overview
  const canCreatePatient=['owner','admin','manager','provider','staff'].includes(selectedOrg?.role||'')
  const canUseTeamChat=location.pathname!=='/team-chat'&&orgReady&&!orgError&&Boolean(selectedOrg?.id)&&['owner','admin','manager','provider','staff','billing','read_only'].includes(selectedOrg?.role||'')
  const canUseAssistant=orgReady&&!orgError&&Boolean(selectedOrg?.id)&&selectedOrg?.role!=='read_only'
  function toggleChat(){if(!chatOpen)performance.mark('oculivo-team-chat-open');setChatInitialized(true);setChatOpen(v=>!v);setAssistantOpen(false)}
  useEffect(()=>{if(!chatOpen)return;const raf=requestAnimationFrame(()=>requestAnimationFrame(()=>{const entries=performance.getEntriesByName('oculivo-team-chat-open','mark');if(!entries.length)return;performance.measure('oculivo-team-chat-panel-visible','oculivo-team-chat-open');const measure=performance.getEntriesByName('oculivo-team-chat-panel-visible','measure').slice(-1)[0];if(measure)console.info('[Oculivo chat] panel visible in '+Math.round(measure.duration)+'ms');performance.clearMarks('oculivo-team-chat-open');performance.clearMeasures('oculivo-team-chat-panel-visible')}));return()=>cancelAnimationFrame(raf)},[chatOpen])
  function toggleAi(){setAssistantOpen(v=>!v);setChatOpen(false)}
  useEffect(()=>{const onEscape=(event:KeyboardEvent)=>{if(event.key==='Escape'){setChatOpen(false);setAssistantOpen(false)}};document.addEventListener('keydown',onEscape);return()=>document.removeEventListener('keydown',onEscape)},[])
  useEffect(()=>{setChatOpen(false);setAssistantOpen(false);setChatInitialized(false)},[selectedOrg?.id])
  function chooseOrg(id:string){localStorage.setItem('oculivo-org-id',id);setSelectedOrgId(id);setOrgMenuOpen(false);window.dispatchEvent(new CustomEvent('oculivo-org-change',{detail:id}))}
  function openNewPatient(){navigate('/patients?new=1')}
  async function signOut(){await supabase.auth.signOut()}

  return <div className="app-shell">
    <aside className={open?'sidebar open':'sidebar'}>
      <div className="sidebar-top"><Brand/><button className="icon-btn mobile-only" onClick={()=>setOpen(false)}><X size={22}/></button></div>
      <div className="practice-wrap"><button className="practice-switch" onClick={()=>setOrgMenuOpen(v=>!v)} aria-expanded={orgMenuOpen}><div className="practice-icon">O</div><div><span>{t.practice}</span><strong>{selectedOrg?.name||t.yourPractice}</strong></div><ChevronDown size={14}/></button>{orgMenuOpen&&<div className="practice-menu">{orgs.map(org=><button key={org.id} className={org.id===selectedOrgId?'active':''} onClick={()=>chooseOrg(org.id)}><strong>{org.name}</strong><span>{org.role}</span></button>)}</div>}</div>
      <nav className="sidebar-nav-scroll" aria-label={lang==='es'?'Navegación principal':'Primary navigation'}>{navGroups.map(group=><div className="nav-section" key={group.key}><div className="nav-section-label">{lang==='es'?group.es:group.en}</div>{nav.filter(item=>item.group===group.key&&canAccessPath(item.path,selectedOrg?.role||'')).map(({key,path,icon:Icon})=><button type="button" key={path} className={location.pathname===path?'nav-item active':'nav-item'} aria-current={location.pathname===path?'page':undefined} onClick={()=>{setOpen(false);navigate(path)}}><Icon size={18}/><span>{t[key]}</span></button>)}</div>)}</nav>
      <div className="sidebar-spacer"/>

      <button type="button" className="help-card" onClick={()=>navigate('/support')}><span>?</span><div><strong>{t.needHelp}</strong><small>{t.contactSupport}</small></div></button>
      <button type="button" className="oculivo-version" onClick={()=>setReleaseOpen(true)} aria-label="Open Oculivo release history">{release.product} · v{release.version}</button>
      <div className="sidebar-foot"><div className="user-chip"><div className="avatar">{name.slice(0,1).toUpperCase()}</div><div><strong>{session.user.email||'Practice owner'}</strong><span>{selectedOrg?.role|| (lang==='es'?'Usuario autenticado':'Authenticated user')}</span></div></div><button className="logout-button" onClick={()=>void signOut()} aria-label={lang==='es'?'Cerrar sesión':'Sign out'} title={lang==='es'?'Cerrar sesión':'Sign out'}><LogOut size={16}/></button></div>
    </aside>
    <div className="app-main">
      <header className="topbar"><button className="icon-btn mobile-only" onClick={()=>setOpen(true)}><Menu size={22}/></button><button className="searchbox search-trigger" onClick={()=>setSearchOpen(true)}><Search size={18}/><span>{t.search}</span></button><button className="kbd" onClick={()=>setSearchOpen(true)}>⌘<small>K</small></button><div className="top-actions"><div className="lang-toggle"><button className={lang==='en'?'active':''} onClick={()=>setLang('en')}>EN</button><button className={lang==='es'?'active':''} onClick={()=>setLang('es')}>ES</button></div>{canAccessPath('/phone',selectedOrg?.role||'')&&<button type="button" className="secondary-action" onClick={()=>navigate('/phone')}><Phone size={16}/>{t.call}</button>}{canAccessPath('/inbox',selectedOrg?.role||'')&&<button type="button" className="icon-action" onClick={()=>navigate('/inbox')} aria-label={lang==='es'?'Abrir bandeja':'Open inbox'} title={lang==='es'?'Abrir bandeja':'Open inbox'}><Bell size={17}/></button>}{canCreatePatient&&<button type="button" className="new-patient" onClick={openNewPatient}><Plus size={17}/>{t.newPatient}</button>}</div></header>
      <div className="context-strip"><div><span>{lang==='es'?'ESPACIO DE TRABAJO':'WORKSPACE'}</span><strong>{currentLabel}</strong></div><div className="context-strip-meta"><span className="context-live-dot"/><span>{selectedOrg?.name||t.yourPractice}</span><span className="context-role">{selectedOrg?.role||'member'}</span></div></div>
      {!orgReady?<div className="live-loading" role="status">{lang==='es'?'Cargando consultorio…':'Loading your practice…'}</div>:orgError?<div className="wf-alert" role="alert">{orgError}</div>:<Routes><Route path="/" element={<LiveOverview key={selectedOrg?.id || 'no-practice'} session={session} lang={lang}/>}/><Route path="/email-blast" element={canAccessPath('/email-blast',selectedOrg?.role||'')?<EmailBlastPage key={selectedOrg?.id || 'no-practice'} lang={lang}/>:<Navigate to="/" replace/>}/><Route path="/esign" element={canAccessPath('/esign',selectedOrg?.role||'')?<ESignaturesPage key={selectedOrg?.id || 'no-practice'} lang={lang}/>:<Navigate to="/" replace/>}/>{Object.entries(moduleCopy[lang]).map(([path,[title,description]])=><Route key={path} path={path} element={canAccessPath(path,selectedOrg?.role||'')?<LiveModulePage key={selectedOrg?.id || 'no-practice'} path={path} title={title} description={description} session={session} lang={lang}/>:<Navigate to="/" replace/>}/>) }<Route path="*" element={<Navigate to="/" replace/>}/></Routes>}
    </div>
    <nav className="oc-mobile-tabs" aria-label={lang==='es'?'Navegación móvil':'Mobile navigation'}>
      <NavLink end to="/" className={({isActive})=>isActive?'active':''}><LayoutDashboard size={20}/><span>{lang==='es'?'Inicio':'Dashboard'}</span></NavLink>
      <NavLink to="/patients" className={({isActive})=>isActive?'active':''}><Users size={20}/><span>{lang==='es'?'Pacientes':'Patients'}</span></NavLink>
      <NavLink to="/schedule" className={({isActive})=>isActive?'active':''}><CalendarDays size={20}/><span>{lang==='es'?'Citas':'Appointments'}</span></NavLink>
      <NavLink to="/optical" className={({isActive})=>isActive?'active':''}><Glasses size={20}/><span>{lang==='es'?'Óptica':'Optical'}</span></NavLink>
      <button type="button" onClick={()=>setOpen(true)}><Menu size={20}/><span>{lang==='es'?'Más':'More'}</span></button>
    </nav>
    <SearchOverlay key={selectedOrg?.id || 'no-practice'} session={session} open={searchOpen} onClose={()=>setSearchOpen(false)} lang={lang} role={selectedOrg?.role||''}/>
    <ReleaseHistory open={releaseOpen} onClose={()=>setReleaseOpen(false)}/>
    {canUseTeamChat&&<div className="oculivo-chat-floating">
      <button type="button" className="oculivo-chat-fab" aria-label={chatOpen?(lang==='es'?'Cerrar chat del equipo':'Close Team Chat'):(lang==='es'?'Abrir chat del equipo':'Open Team Chat')} aria-expanded={chatOpen} aria-controls="oculivo-floating-chat-panel"
        onPointerEnter={()=>{void import('./components/LiveModules')}} onFocus={()=>{void import('./components/LiveModules')}} onClick={toggleChat}>
        <MessageSquareText size={20}/><span>{lang==='es'?'Chat del equipo':'Team Chat'}</span>
      </button>
      {chatInitialized&&<div className={chatOpen?'oculivo-chat-layer is-open':'oculivo-chat-layer'} aria-hidden={!chatOpen}>
        {chatOpen&&<button type="button" className="oculivo-chat-backdrop" aria-label={lang==='es'?'Cerrar chat del equipo':'Close Team Chat'} onClick={()=>setChatOpen(false)}/>}
        <section className="oculivo-chat-panel" id="oculivo-floating-chat-panel" role="dialog" aria-modal={chatOpen} aria-label={lang==='es'?'Chat del equipo':'Team Chat'}>
          <header className="oculivo-chat-panel-head"><strong>{lang==='es'?'Chat del equipo':'Team Chat'}</strong><div>
            {canUseAssistant&&<button type="button" onClick={()=>{setChatOpen(false);setAssistantOpen(true)}} aria-label={lang==='es'?'Abrir asistente de IA':'Open AI Assistant'}><Sparkles size={15}/> AI</button>}
            <button type="button" onClick={()=>{setChatOpen(false);navigate('/team-chat')}}>{lang==='es'?'Página completa':'Full Page'}</button>
            <button type="button" aria-label={lang==='es'?'Cerrar chat':'Close Chat'} onClick={()=>setChatOpen(false)}><X size={19}/></button>
          </div></header>
          <div className="oculivo-chat-panel-content"><TeamChat key={selectedOrg?.id} session={session} lang={lang} embedded active={chatOpen}/></div>
        </section>
      </div>}
    </div>}
    {canUseAssistant&&<button type="button" className="oculivo-ai-fab" aria-label={assistantOpen?(lang==='es'?'Cerrar asistente de IA':'Close AI Assistant'):(lang==='es'?'Abrir asistente de IA':'Open AI Assistant')} aria-expanded={assistantOpen} onClick={toggleAi}>
      <Sparkles size={20}/><span>AI</span>
    </button>}
    {canUseAssistant&&<AssistantDrawer key={selectedOrg?.id || "no-practice"} session={session} lang={lang} open={assistantOpen} organizationId={selectedOrg?.id || ""} onClose={()=>setAssistantOpen(false)}/>}

    {open&&<div className="overlay" onClick={()=>setOpen(false)}/>}
  </div>
}

export default function App(){
  const [session,setSession]=useState<Session|null|undefined>(undefined)
  useEffect(()=>{
    supabase.auth.getSession().then(({data})=>setSession(data.session))
    const {data}=supabase.auth.onAuthStateChange((_event,next)=>setSession(next))
    return ()=>data.subscription.unsubscribe()
  },[])
  if(session===undefined)return <main className="center-page"><div className="loader">Oculivo…</div></main>
  return <Routes><Route path="/office-sign/:token" element={<PublicSignPage/>}/><Route path="/login" element={session?<Navigate to="/" replace/>:<Login/>}/><Route path="/reset-password" element={<ResetPassword/>}/><Route path="/*" element={session?<Shell session={session}/>:<Navigate to="/login" replace/>}/></Routes>
}
