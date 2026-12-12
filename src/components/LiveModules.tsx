import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { CalendarDays, MessageSquareText, Plus, RefreshCw, Send, Users, Glasses, CircleDollarSign, BarChart3, ArrowUpRight } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { BillingOps, ClinicalOps, DocumentsOps, OpticalOps, PatientsOps, ScheduleOps, SupportOps, TimeclockOps } from './OperationalModules'
import { InboxComms, PhoneOps } from './CommunicationsModules'

type Row = Record<string, unknown>
function localized(v:unknown,lang:'en'|'es'){
 const raw=text(v),k=raw.toLowerCase().replace(/[ -]+/g,'_')
 if(lang!=='es')return raw
 const m:Record<string,string>={active:'Activo',archived:'Archivado',inactive:'Inactivo',draft:'Borrador',signed:'Firmado',pending:'Pendiente',scheduled:'Programada',confirmed:'Confirmada',completed:'Completada',cancelled:'Cancelada',canceled:'Cancelada',paid:'Pagada',unpaid:'Sin pagar',partial:'Parcial',open:'Abierto',closed:'Cerrado',email:'Correo',sms:'SMS',phone:'Teléfono',general:'General'}
 return m[k]||raw
}

type OrgContext = {
  organizationId: string
  role: string
  organizationName: string
}

const TABLE_BY_PATH: Record<string, string> = {
  '/schedule': 'appointments',
  '/patients': 'patients',
  '/clinical': 'clinical_records',
  '/optical': 'optical_orders',
  '/inbox': 'communication_threads',
  '/phone': 'communication_messages',
  '/timeclock': 'time_entries',
  '/billing': 'invoices',
  '/support': 'support_tickets',
}

function text(value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return ''
}

function prettyKey(key: string) {
  return key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

function rowTitle(row: Row) {
  const first = text(row.first_name)
  const last = text(row.last_name)
  if (first || last) return [first, last].filter(Boolean).join(' ')
  for (const key of ['name','title','subject','patient_name','file_name','document_type','status','body','description']) {
    const value = text(row[key])
    if (value) return value
  }
  return 'Record'
}

function rowMeta(row: Row) {
  const bits: string[] = []
  for (const key of ['email','phone','status','type','channel','document_type','created_at','scheduled_at','appointment_date','clock_in']) {
    const value = text(row[key])
    if (value) bits.push(key.endsWith('_at') || key.includes('date') ? value.replace('T',' ').slice(0,16) : value)
    if (bits.length >= 3) break
  }
  return bits.join(' · ')
}

// Practice metadata is shared across routed pages. In-flight requests are coalesced,
// while office switches invalidate the cache; never share entries between users.
const practiceCache = new Map<string,{value:OrgContext;cachedAt:number}>()
const practiceInflight = new Map<string,Promise<OrgContext>>()
const PRACTICE_TTL_MS = 120_000
async function resolvePractice(userId:string,preferred:string):Promise<OrgContext>{
  const key=userId+':'+preferred
  const cached=practiceCache.get(key)
  if(cached && Date.now()-cached.cachedAt<PRACTICE_TTL_MS)return cached.value
  const pending=practiceInflight.get(key)
  if(pending)return pending
  const request=(async()=>{
    const memberships=await supabase.from('organization_memberships')
      .select('organization_id,role,is_active').eq('user_id',userId).eq('is_active',true)
    if(memberships.error)throw new Error(memberships.error.message)
    if(!memberships.data?.length)throw new Error('No active Oculivo organization membership was found for this account.')
    const selected=memberships.data.find(m=>String(m.organization_id)===preferred)||memberships.data[0]
    const organizationId=String(selected.organization_id)
    const organization=await supabase.from('organizations').select('name').eq('id',organizationId).maybeSingle()
    if(organization.error)throw new Error(organization.error.message)
    const value:OrgContext={organizationId,role:text(selected.role)||'member',organizationName:text(organization.data?.name)||'Your practice'}
    practiceCache.set(key,{value,cachedAt:Date.now()})
    return value
  })()
  practiceInflight.set(key,request)
  try{return await request}finally{practiceInflight.delete(key)}
}
function useOrg(session:Session){
  const [selectionVersion,setSelectionVersion]=useState(0)
  const preferred=localStorage.getItem('oculivo-org-id')||''
  const cacheKey=session.user.id+':'+preferred
  const initial=practiceCache.get(cacheKey)
  const [org,setOrg]=useState<OrgContext|null>(initial?.value||null)
  const [error,setError]=useState('')
  const [loading,setLoading]=useState(!initial)
  useEffect(()=>{
    const change=()=>{practiceCache.clear();setOrg(null);setSelectionVersion(v=>v+1)}
    window.addEventListener('oculivo-org-change',change)
    return()=>window.removeEventListener('oculivo-org-change',change)
  },[])
  useEffect(()=>{
    let active=true
    const wanted=localStorage.getItem('oculivo-org-id')||''
    const cache=practiceCache.get(session.user.id+':'+wanted)
    if(cache&&Date.now()-cache.cachedAt<PRACTICE_TTL_MS){setOrg(cache.value);setError('');setLoading(false);return()=>{active=false}}
    setLoading(true);setError('')
    void resolvePractice(session.user.id,wanted).then(value=>{
      if(!active)return
      if(wanted!==value.organizationId)localStorage.setItem('oculivo-org-id',value.organizationId)
      setOrg(value);setLoading(false)
    }).catch(err=>{
      if(!active)return
      setOrg(null);setError(err instanceof Error?err.message:'Practice unavailable');setLoading(false)
    })
    return()=>{active=false}
  },[session.user.id,selectionVersion])
  return {org,error,loading}
}

function Empty({message,lang='en'}:{message:string;lang?:'en'|'es'}) {
  return <div className="live-empty"><strong>{message}</strong><p>{lang==='es'?'Cuando se agreguen datos a Oculivo aparecerán aquí automáticamente.':'When data is added to Oculivo it will appear here automatically.'}</p></div>
}

function ErrorBox({message,lang='en'}:{message:string;lang?:'en'|'es'}) {
  return <div className="live-error"><strong>{lang==='es'?'No se pudo cargar este espacio de trabajo':'Unable to load this workspace'}</strong><p>{message}</p></div>
}

function Records({rows,lang='en'}:{rows:Row[];lang?:'en'|'es'}) {
  if (!rows.length) return <Empty message={lang==='es'?'Aún no hay registros':'No records yet'} lang={lang} />
  return <div className="record-list">
    {rows.map((row,index) => {
      const id = text(row.id) || String(index)
      const visible = Object.entries(row)
        .filter(([key,value]) => !['id','organization_id','patient_id','provider_id','user_id','sender_id','channel_id'].includes(key) && text(value))
        .slice(0,6)
      return <article className="record-card" key={id}>
        <div className="record-card-head"><div><strong>{rowTitle(row)}</strong><span>{rowMeta(row)}</span></div>{text(row.status) && <span className="status-badge">{localized(row.status,lang)}</span>}</div>
        <div className="record-fields">{visible.map(([key,value]) => <div key={key}><span>{prettyKey(key)}</span><b>{text(value).slice(0,120)}</b></div>)}</div>
      </article>
    })}
  </div>
}

function GenericLivePage({path,title,description,session,lang}:{path:string;title:string;description:string;session:Session;lang:'en'|'es'}) {
  const {org,error:orgError,loading:orgLoading} = useOrg(session)
  const [rows,setRows] = useState<Row[]>([])
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')

  const table = TABLE_BY_PATH[path]

  async function load() {
    if (!org || !table) return
    setLoading(true)
    setError('')
    const result = await supabase.from(table).select('*').eq('organization_id',org.organizationId).limit(50)
    if (result.error) setError(result.error.message)
    else setRows((result.data || []) as Row[])
    setLoading(false)
  }

  useEffect(() => { void load() }, [org?.organizationId,table])

  return <section className="page">
    <div className="page-head">
      <div><span className="date-kicker">{lang==='es'?'DATOS DE OCULIVO EN VIVO':'LIVE OCULIVO DATA'}</span><h1>{title}</h1><p>{description}</p></div>
      <button className="refresh-button" onClick={()=>void load()} disabled={loading || !org}><RefreshCw size={15}/>{loading?(lang==='es'?'Cargando…':'Loading…'):(lang==='es'?'Actualizar':'Refresh')}</button>
    </div>
    {org && <div className="org-context"><strong>{org.organizationName}</strong><span>{org.role}</span></div>}
    <div className="panel live-panel">
      {orgLoading || loading ? <div className="live-loading">{lang==='es'?`Cargando ${title.toLowerCase()}…`:`Loading ${title.toLowerCase()}…`}</div> :
       orgError ? <ErrorBox message={orgError} lang={lang}/> :
       error ? <ErrorBox message={error} lang={lang}/> :
       <Records rows={rows} lang={lang}/>}
    </div>
  </section>
}

export function TeamChat({session,lang,embedded=false}:{session:Session;lang:'en'|'es';embedded?:boolean}) {
  const {org,error:orgError,loading:orgLoading} = useOrg(session)
  const [channels,setChannels] = useState<Row[]>([])
  const [channelId,setChannelId] = useState('')
  const [messages,setMessages] = useState<Row[]>([])
  const [body,setBody] = useState('')
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [newChannel,setNewChannel] = useState('')
  const [channelsLoading,setChannelsLoading] = useState(false)
  const [messagesLoading,setMessagesLoading] = useState(false)
  const [messageLimit,setMessageLimit] = useState(200)
  const channelsRequest = useRef(0)
  const messagesRequest = useRef(0)

  async function loadChannels() {
    if (!org) return
    const request=++channelsRequest.current
    const started=performance.now()
    setChannelsLoading(true)
    const result = await supabase.from('team_channels').select('*').eq('organization_id',org.organizationId).order('created_at',{ascending:true})
    if (request!==channelsRequest.current) return
    setChannelsLoading(false)
    console.info('[Oculivo chat] channel list loaded in '+Math.round(performance.now()-started)+'ms')
    if (result.error) { setError(result.error.message); return }
    setError('')
    const next = (result.data || []) as Row[]
    setChannels(next)
    setChannelId(current=>next.some(c=>String(c.id)===current)?current:(next[0]?.id?String(next[0].id):''))
  }

  async function loadMessages(id=channelId) {
    const request=++messagesRequest.current
    const started=performance.now()
    if (!org || !id) { setMessages([]);setMessagesLoading(false);return }
    setMessagesLoading(true)
    const result = await supabase.from('team_messages').select('*').eq('organization_id',org.organizationId).eq('channel_id',id).order('created_at',{ascending:false}).limit(messageLimit)
    if (request!==messagesRequest.current) return
    setMessagesLoading(false)
    console.info('[Oculivo chat] active conversation loaded in '+Math.round(performance.now()-started)+'ms')
    if (result.error) setError(result.error.message)
    else {setError('');setMessages(((result.data || []) as Row[]).reverse())}
  }

  useEffect(()=>{channelsRequest.current++;messagesRequest.current++;setChannels([]);setChannelId('');setMessages([]);void loadChannels();return()=>{channelsRequest.current++;messagesRequest.current++}},[org?.organizationId])
  useEffect(()=>{messagesRequest.current++;setMessages([]);setMessageLimit(200)},[channelId,org?.organizationId])
  useEffect(()=>{void loadMessages(channelId)},[channelId,org?.organizationId,messageLimit])

  // Live updates are scoped to the active practice and channel.
  // PostgreSQL RLS remains the authoritative authorization boundary.
  useEffect(()=>{
    if (!org?.organizationId || !channelId) return
    let active = true
    let refreshTimer:ReturnType<typeof setTimeout>|undefined
    const subscription = supabase
      .channel(`oculivo-team-messages-${org.organizationId}-${channelId}`)
      .on('postgres_changes',{
        event:'*',
        schema:'public',
        table:'team_messages',
        filter:`channel_id=eq.${channelId}`
      },()=>{
        if (!active) return
        if (refreshTimer) clearTimeout(refreshTimer)
        refreshTimer=setTimeout(()=>{if(active)void loadMessages(channelId)},180)
      })
      .subscribe()
    return ()=>{
      active = false
      if (refreshTimer) clearTimeout(refreshTimer)
      void supabase.removeChannel(subscription)
    }
  },[org?.organizationId,channelId])

  // Channel memberships may change between visits. Reload the accessible
  // channel inventory when the tab regains focus without requiring an
  // additional publication on team_channels.
  useEffect(()=>{
    if (!org?.organizationId) return
    const refresh = ()=>{ if (document.visibilityState === 'visible') void loadChannels() }
    document.addEventListener('visibilitychange',refresh)
    return ()=>document.removeEventListener('visibilitychange',refresh)
  },[org?.organizationId])


  async function createChannel(name='general') {
    if (!org || !['owner','admin'].includes(org?.role||'')) return
    const clean=name.trim().toLowerCase().replace(/[^a-z0-9-_ ]+/g,'').replace(/\s+/g,'-').slice(0,40)
    if(!clean)return
    setBusy(true); setError('')
    const existing=channels.find(c=>text(c.name).toLowerCase()===clean)
    if(existing){setChannelId(String(existing.id));setNewChannel('');setBusy(false);return}
    const result = await supabase.from('team_channels').insert({
      organization_id: org.organizationId,
      name: clean,
      description: clean==='general' ? (document.documentElement.lang==='es'?'Chat general del consultorio':'Practice-wide team chat') : (document.documentElement.lang==='es'?'Canal del equipo del consultorio':'Practice team channel'),
      is_private: false,
      created_by: session.user.id,
    }).select('*').single()
    if (result.error) setError(result.error.message)
    else {
      await loadChannels()
      if (result.data?.id) setChannelId(String(result.data.id))
      setNewChannel('')
    }
    setBusy(false)
  }

  async function sendMessage(e:React.FormEvent) {
    e.preventDefault()
    if (!org || !channelId || !body.trim() || org?.role==='read_only') return
    setBusy(true); setError('')
    const result = await supabase.from('team_messages').insert({
      organization_id: org.organizationId,
      channel_id: channelId,
      sender_id: session.user.id,
      body: body.trim(),
    })
    if (result.error) setError(result.error.message)
    else { setBody(''); await loadMessages(channelId) }
    setBusy(false)
  }

  return <section className={embedded?'page oc-chat-embedded':'page'}>
    {!embedded&&<div className="page-head"><div><span className="date-kicker">{lang==='es'?'CHAT DEL EQUIPO EN VIVO':'LIVE TEAM CHAT'}</span><h1>{lang==='es'?'Chat del equipo':'Team Chat'}</h1><p>{lang==='es'?'Canales del consultorio y conversaciones internas del personal.':'Practice channels and internal staff conversations.'}</p></div><button className="refresh-button" onClick={()=>{void loadChannels();void loadMessages()}}><RefreshCw size={15}/>{lang==='es'?'Actualizar':'Refresh'}</button></div>}
    {orgLoading ? <div className="live-loading">{lang==='es'?'Cargando chat del equipo…':'Loading team chat…'}</div> : orgError ? <ErrorBox message={orgError} lang={lang}/> :
    <div className="chat-layout">
      <aside className="chat-channels">
        <div className="chat-channel-title"><strong>{lang==='es'?'Canales':'Channels'}</strong>{['owner','admin'].includes(org?.role||'')&&!channels.length&&<button onClick={()=>void createChannel('general')} disabled={busy}><Plus size={14}/>General</button>}</div>
        {['owner','admin'].includes(org?.role||'')&&<form className="chat-channel-create" onSubmit={e=>{e.preventDefault();void createChannel(newChannel)}}><input value={newChannel} onChange={e=>setNewChannel(e.target.value)} placeholder={lang==='es'?'Nuevo canal':'New channel'}/><button type="submit" disabled={busy||!newChannel.trim()}><Plus size={13}/></button></form>}
        {channelsLoading&&!channels.length&&<div className="oculivo-chat-loading" role="status">{lang==='es'?'Cargando canales…':'Loading channels…'}</div>}
        {channels.map(c=><button key={String(c.id)} className={channelId===String(c.id)?'active':''} onClick={()=>setChannelId(String(c.id))}># {text(c.name)||(lang==='es'?'canal':'channel')}{c.is_private===true?' 🔒':''}</button>)}
      </aside>
      <section className="panel chat-main">
        {error && <ErrorBox message={error} lang={lang}/>}
        {!channelId ? <Empty message={lang==='es'?'Aún no hay canal del equipo':'No team channel yet'} lang={lang}/> :
        <>
          <header className="oc-chat-channel-header"><div><span>{lang==='es'?'CANAL DEL CONSULTORIO':'PRACTICE CHANNEL'}</span><h2># {text(channels.find(c=>String(c.id)===channelId)?.name)||(lang==='es'?'general':'general')}</h2></div><small>{lang==='es'?'Mensajes internos del equipo':'Private team collaboration'}</small></header>
          <div className="chat-messages">{messages.length>=messageLimit&&!messagesLoading&&<button type="button" className="oculivo-chat-load-older" onClick={()=>setMessageLimit(v=>v+200)}>{lang==='es'?'Cargar mensajes anteriores':'Load older messages'}</button>}{messagesLoading&&!messages.length?<div className="oculivo-chat-loading" role="status">{lang==='es'?'Cargando mensajes…':'Loading messages…'}</div>:messages.length ? messages.map((m,i)=><div className={String(m.sender_id)===session.user.id?'chat-message mine':'chat-message'} key={text(m.id)||String(i)}><div><strong>{String(m.sender_id)===session.user.id?(lang==='es'?'Tú':'You'):(lang==='es'?'Miembro del equipo':'Team member')}</strong><span>{text(m.created_at).replace('T',' ').slice(0,16)}</span></div><p>{text(m.body)}</p></div>) : <Empty message={lang==='es'?'Aún no hay mensajes':'No messages yet'} lang={lang}/>}</div>
          {org?.role==='read_only'?<div className="inbox-readonly-note">{lang==='es'?'Tu rol tiene acceso de solo lectura.':'Your role has read-only access.'}</div>:<form className="chat-compose" onSubmit={sendMessage}><input value={body} onChange={e=>setBody(e.target.value)} placeholder={lang==='es'?'Mensaje al equipo…':'Message the team…'} /><button type="submit" disabled={busy || !body.trim()}><Send size={16}/>{lang==='es'?'Enviar':'Send'}</button></form>}
        </>}
      </section>
    </div>}
  </section>
}

function ManualPage({lang}:{lang:'en'|'es'}) {
  const sections = lang==='es' ? [
    ['Primeros pasos','Inicia sesión, elige tu consultorio, revisa el Resumen y usa la navegación izquierda para moverte por los flujos de pacientes y operaciones.'],
    ['Agenda','Usa Agenda para citas y coordinación de proveedores. Las reservas del sitio web y las citas creadas por el personal aparecen en el mismo flujo.'],
    ['Pacientes y clínica','Los registros de pacientes conectan contacto, citas, registros clínicos, documentos, óptica, seguros y facturación.'],
    ['Comunicaciones','Bandeja reúne correo y SMS; Teléfono permite llamadas desde el navegador y envío de fax PDF; Chat del equipo mantiene separada la colaboración interna.'],
    ['Seguridad','Oculivo usa acceso por organización y seguridad a nivel de fila en Supabase para separar los datos de cada consultorio.'],
  ] : [
    ['Getting started','Sign in, choose your practice, review the Overview, and use the left navigation to move through patient and office workflows.'],
    ['Scheduling','Use Schedule for appointments and provider coordination. Website bookings and staff-created appointments appear in the same operational flow.'],
    ['Patients & clinical','Patient records connect practice contact information with appointments, clinical records, documents, optical, insurance, and billing workflows.'],
    ['Communications','Inbox handles email and SMS; Phone supports browser calls and private PDF fax sending; Team Chat keeps internal collaboration separate.'],
    ['Security','Oculivo uses organization-scoped access controls and Supabase row-level security to keep practice data separated.'],
  ]
  return <section className="page"><div className="page-head"><div><span className="date-kicker">{lang==='es'?'MANUAL DE OCULIVO':'OCULIVO MANUAL'}</span><h1>Manual</h1><p>{lang==='es'?'Guía rápida del producto para el personal del consultorio.':'Quick product guidance for practice staff.'}</p></div></div><div className="manual-grid">{sections.map(([title,body])=><article className="panel manual-card" key={title}><h2>{title}</h2><p>{body}</p></article>)}</div></section>
}

export function LiveModulePage({path,title,description,session,lang}:{path:string;title:string;description:string;session:Session;lang:'en'|'es'}) {
  if (path === '/patients') return <section className="page"><PatientsOps session={session} lang={lang}/></section>
  if (path === '/schedule') return <section className="page"><ScheduleOps session={session} lang={lang}/></section>
  if (path === '/clinical') return <section className="page"><ClinicalOps session={session} lang={lang}/></section>
  if (path === '/optical') return <section className="page"><OpticalOps session={session} lang={lang}/></section>
  if (path === '/timeclock') return <section className="page"><TimeclockOps session={session} lang={lang}/></section>
  if (path === '/billing') return <section className="page"><BillingOps session={session} lang={lang}/></section>
  if (path === '/documents') return <section className="page"><DocumentsOps session={session} lang={lang}/></section>
  if (path === '/inbox') return <section className="page"><InboxComms session={session} lang={lang}/></section>
  if (path === '/phone') return <section className="page"><PhoneOps session={session} lang={lang}/></section>
  if (path === '/support') return <section className="page"><SupportOps session={session} lang={lang}/></section>
  if (path === '/team-chat') return <TeamChat session={session} lang={lang}/>
  if (path === '/manual') return <ManualPage lang={lang}/>
  if (path === '/reports') return <ReportsPage session={session} lang={lang}/>
  return <GenericLivePage path={path} title={title} description={description} session={session} lang={lang}/>
}

export function LiveOverview({session,lang}:{session:Session;lang:'en'|'es'}) {
  const {org,error:orgError,loading:orgLoading} = useOrg(session)
  const [stats,setStats] = useState({appointments:0,patients:0,conversations:0,timeEntries:0,visitsMonth:0,ordersMonth:0,ordersTotal:0,billingCollected:0,invoiceCount:0,teamMessages:0})
  const [orders,setOrders]=useState<Row[]>([])
  const [invoices,setInvoices]=useState<Row[]>([])
  const [volume,setVolume]=useState<Row[]>([])
  const [payments,setPayments]=useState<Row[]>([])
  const [appointments,setAppointments] = useState<Row[]>([])
  const [patientNames,setPatientNames] = useState<Record<string,string>>({})
  const [loading,setLoading] = useState(true)
  const [error,setError] = useState('')
  const [loadedOrg,setLoadedOrg]=useState('')
  const requestId=useRef(0)

  async function load() {
    const request=++requestId.current
    if (!org) {setLoading(false);return}
    setLoading(true); setError('')
    try{
    const canReadCommunications=['owner','admin','manager','provider','staff'].includes(org.role)
    const today=new Date();const dayStart=new Date(today.getFullYear(),today.getMonth(),today.getDate()).toISOString();const tomorrow=new Date(today.getFullYear(),today.getMonth(),today.getDate()+1).toISOString();const monthStart=new Date(today.getFullYear(),today.getMonth(),1).toISOString();const nextMonth=new Date(today.getFullYear(),today.getMonth()+1,1).toISOString();const sixMonthStart=new Date(today.getFullYear(),today.getMonth()-5,1).toISOString()
    const canSeeBilling=['owner','admin','manager','billing'].includes(org.role)
    // Count unique patient IDs, not the number of appointments. Pages are scoped by RLS and organization.
    const uniquePatientsMonthToDate=async()=>{
      const patients=new Set<string>()
      const pageSize=500
      for(let start=0;start<100000;start+=pageSize){
        const result=await supabase.from('appointments').select('patient_id').eq('organization_id',org.organizationId).gte('starts_at',monthStart).lt('starts_at',tomorrow).order('starts_at',{ascending:true}).order('id',{ascending:true}).range(start,start+pageSize-1)
        if(result.error)return {count:0,error:result.error}
        const rows=result.data||[]
        for(const row of rows)if(row.patient_id)patients.add(String(row.patient_id))
        if(rows.length<pageSize)return {count:patients.size,error:null}
      }
      return {count:0,error:{message:'Patient volume exceeds the supported reporting range; no partial count is shown.'}}
    }
    const [a,p,c,t,arows,visitMonth,orderMonth,orderRows,invoiceRows,paymentRows,volumeRows,teamCount,invoiceCount] = await Promise.all([
      supabase.from('appointments').select('id',{count:'exact',head:true}).eq('organization_id',org.organizationId).gte('starts_at',dayStart).lt('starts_at',tomorrow),
      supabase.from('patients').select('id',{count:'exact',head:true}).eq('organization_id',org.organizationId),
      canReadCommunications
        ? supabase.from('communication_threads').select('id',{count:'exact',head:true}).eq('organization_id',org.organizationId)
        : Promise.resolve({count:0,error:null}),
      supabase.from('time_entries').select('id',{count:'exact',head:true}).eq('organization_id',org.organizationId),
      supabase.from('appointments').select('id,patient_id,starts_at,ends_at,status,appointment_type,room').eq('organization_id',org.organizationId).gte('starts_at',dayStart).lt('starts_at',tomorrow).order('starts_at',{ascending:true}).limit(8),
      uniquePatientsMonthToDate(),
      supabase.from('optical_orders').select('id',{count:'exact',head:true}).eq('organization_id',org.organizationId).gte('created_at',monthStart).lt('created_at',nextMonth),
      supabase.from('optical_orders').select('id,status,created_at').eq('organization_id',org.organizationId).order('created_at',{ascending:false}).limit(150),
      canSeeBilling?supabase.from('invoices').select('id,patient_amount,amount_paid,subtotal').eq('organization_id',org.organizationId).order('created_at',{ascending:false}).limit(150):Promise.resolve({data:[],error:null}),
      canSeeBilling?supabase.from('payments').select('id,amount,created_at').eq('organization_id',org.organizationId).gte('created_at',monthStart).lt('created_at',nextMonth).limit(500):Promise.resolve({data:[],error:null}),
      supabase.from('appointments').select('id,starts_at').eq('organization_id',org.organizationId).gte('starts_at',sixMonthStart).limit(1000),
      supabase.from('team_messages').select('id',{count:'exact',head:true}).eq('organization_id',org.organizationId),
      canSeeBilling?supabase.from('invoices').select('id',{count:'exact',head:true}).eq('organization_id',org.organizationId):Promise.resolve({count:0,error:null}),
    ])
    const ids = [...new Set((arows.data||[]).map((row:any)=>String(row.patient_id||'')).filter(Boolean))]
    const patients = ids.length ? await supabase.from('patients').select('id,first_name,last_name').eq('organization_id',org.organizationId).in('id',ids) : {data:[],error:null}
    if(request!==requestId.current)return
    const firstError = a.error || p.error || c.error || t.error || arows.error || patients.error || visitMonth.error || orderMonth.error || orderRows.error || invoiceRows.error || paymentRows.error || volumeRows.error || teamCount.error || invoiceCount.error
    if (firstError) setError(firstError.message)
    setStats({appointments:a.count||0,patients:p.count||0,conversations:c.count||0,timeEntries:t.count||0,visitsMonth:visitMonth.count||0,ordersMonth:orderMonth.count||0,ordersTotal:(orderRows.data||[]).length,billingCollected:(paymentRows.data||[]).reduce((sum:any,r:any)=>sum+Number(r.amount||0),0),invoiceCount:invoiceCount.count||0,teamMessages:teamCount.count||0})
    setOrders((orderRows.data||[]) as Row[]);setInvoices((invoiceRows.data||[]) as Row[]);setPayments((paymentRows.data||[]) as Row[]);setVolume((volumeRows.data||[]) as Row[])
    setAppointments((arows.data||[]) as Row[])
    setPatientNames(Object.fromEntries((patients.data||[]).map((x:any)=>[String(x.id),[x.first_name,x.last_name].filter(Boolean).join(' ')||'Patient'])))
    setLoadedOrg(org.organizationId)
    setLoading(false)
    }catch(err){if(request===requestId.current){setError(err instanceof Error?err.message:'Dashboard data unavailable');setLoadedOrg(org.organizationId);setLoading(false)}}
  }

  useEffect(()=>{requestId.current++;setLoadedOrg('');setStats({appointments:0,patients:0,conversations:0,timeEntries:0,visitsMonth:0,ordersMonth:0,ordersTotal:0,billingCollected:0,invoiceCount:0,teamMessages:0});setAppointments([]);setPatientNames({});setOrders([]);setInvoices([]);setVolume([]);setPayments([]);void load();return()=>{requestId.current++}},[org?.organizationId])


  const today=new Date()
  const collected=stats.billingCollected
  const gross=invoices.reduce((v,r)=>v+Number(r.subtotal||0),0)
  const outstanding=invoices.reduce((v,r)=>v+Math.max(0,Number(r.patient_amount||0)-Number(r.amount_paid||0)),0)
  const orderCount=(status:string[])=>orders.filter(o=>status.includes(String(o.status||'').toLowerCase())).length
  const opticalDone=orderCount(['dispensed','delivered','completed'])
  const opticalReady=orderCount(['ready','ready_for_pickup'])
  const opticalPending=Math.max(0,orders.length-opticalDone-opticalReady-orderCount(['cancelled','canceled']))
  const tasks=[
    {to:'/optical',label:lang==='es'?'Órdenes ópticas pendientes':'Pending optical orders',value:opticalPending},
    {to:'/schedule',label:lang==='es'?'Citas pendientes de hoy':'Remaining appointments today',value:appointments.filter(a=>new Date(String(a.starts_at||0)).getTime()>Date.now()).length},
    ...(['owner','admin','manager','billing'].includes(org?.role||'')?[{to:'/billing',label:lang==='es'?'Facturas con saldos':'Invoices with balances',value:invoices.filter(r=>Number(r.patient_amount||0)>Number(r.amount_paid||0)).length}]:[])
  ]
  const months=Array.from({length:6},(_,idx)=>new Date(today.getFullYear(),today.getMonth()-5+idx,1))
  const volumes=months.map(m=>volume.filter(r=>{const date=new Date(String(r.starts_at||''));return date.getFullYear()===m.getFullYear()&&date.getMonth()===m.getMonth()}).length)
  const maxVolume=Math.max(1,...volumes)
  const volPoints=volumes.map((v,j)=>String(24+j*69)+','+String(137-110*v/maxVolume)).join(' ')
  const fmtMoney=(v:number)=>v.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2})
  const canSeeBilling=['owner','admin','manager','billing'].includes(org?.role||'')
  const fmtDate=(v:any)=>v?new Date(v).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'—'
  const fmtTime=(v:any)=>v?new Date(v).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'—'

  // Shortcuts only navigate to real modules. Metrics above remain live,
  // organization-scoped Supabase counts rather than marketing demo figures.
  const canUseCommunications=['owner','admin','manager','provider','staff'].includes(org?.role||'')
  const workspaceLinks=[
    {to:'/schedule',name:lang==='es'?'Agenda':'Scheduling',desc:lang==='es'?'Citas y disponibilidad':'Appointments and availability',Icon:CalendarDays},
    {to:'/patients',name:lang==='es'?'Pacientes':'Patient records',desc:lang==='es'?'Perfiles e historial':'Profiles and history',Icon:Users},
    {to:'/optical',name:lang==='es'?'Óptica':'Optical operations',desc:lang==='es'?'Inventario y pedidos':'Inventory and orders',Icon:Glasses},
    {to:'/billing',name:lang==='es'?'Facturación':'Billing',desc:lang==='es'?'Facturas y pagos':'Invoices and payments',Icon:CircleDollarSign},
    {to:'/reports',name:lang==='es'?'Reportes':'Reports',desc:lang==='es'?'Actividad del consultorio':'Practice activity',Icon:BarChart3},
    ...(canUseCommunications?[{to:'/inbox',name:lang==='es'?'Bandeja':'Communications',desc:lang==='es'?'Mensajes y seguimiento':'Messages and follow-up',Icon:MessageSquareText}]:[]),
  ]

  if(org&&loadedOrg!==org.organizationId)return <section className="page oc-showcase-dashboard"><div className="live-loading" role="status">{lang==='es'?'Cargando datos del consultorio…':'Loading practice dashboard…'}</div></section>
  return <section className="page overview-page oc-showcase-dashboard">
    <header className="oc-home-header">
      <div><h1>{lang==='es'?'Buenos días':'Good morning'}{session.user.user_metadata?.full_name?', '+String(session.user.user_metadata.full_name):''}.</h1><p>{lang==='es'?'Tu consultorio visual de un vistazo.':'Your eye care practice at a glance.'}</p></div>
      <div className="oc-home-date"><CalendarDays size={15}/>{today.toLocaleDateString(lang==='es'?'es-US':'en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'})}<button type="button" onClick={()=>void load()} aria-label={lang==='es'?'Actualizar':'Refresh'}><RefreshCw size={16}/></button></div>
    </header>
    {orgError&&<ErrorBox message={orgError} lang={lang}/>}
    {error&&<ErrorBox message={error} lang={lang}/>}
    <div className="oc-home-kpis">
      <Link to="/schedule" className="oc-home-kpi"><span><CalendarDays size={19}/>{lang==='es'?'Citas de hoy':'Appointments Today'}</span><strong>{orgLoading||loading?'…':stats.appointments.toLocaleString()}</strong><small>{lang==='es'?'Programadas para hoy':'Scheduled for today'}</small></Link>
      <Link to="/schedule" className="oc-home-kpi mint"><span><Users size={19}/>{lang==='es'?'Pacientes únicos (mes)':'Unique Patients (MTD)'}</span><strong>{orgLoading||loading?'…':stats.visitsMonth.toLocaleString()}</strong><small>{lang==='es'?'Pacientes distintos con citas en el mes':'Distinct patients with appointments MTD'}</small></Link>
      <Link to="/optical" className="oc-home-kpi"><span><Glasses size={19}/>{lang==='es'?'Órdenes ópticas (mes)':'Optical Orders (MTD)'}</span><strong>{orgLoading||loading?'…':stats.ordersMonth.toLocaleString()}</strong><small>{lang==='es'?'Órdenes del mes':'Orders this month'}</small></Link>
      {canSeeBilling?<Link to="/billing" className="oc-home-kpi mint"><span><CircleDollarSign size={19}/>{lang==='es'?'Cobros del mes':'Billing Collected (MTD)'}</span><strong>{orgLoading||loading?'…':fmtMoney(collected)}</strong><small>{lang==='es'?'Pagos registrados':'Recorded payments this month'}</small></Link>:
      <Link to="/patients" className="oc-home-kpi mint"><span><Users size={19}/>{lang==='es'?'Pacientes':'Patients'}</span><strong>{orgLoading||loading?'…':stats.patients.toLocaleString()}</strong><small>{lang==='es'?'Pacientes del consultorio':'Practice patients'}</small></Link>}
    </div>
    <div className="oc-home-row oc-home-two">
      <section className="oc-home-card"><header><h2>{lang==='es'?'Citas de hoy':"Today's Appointments"}</h2><Link to="/schedule">{lang==='es'?'Ver agenda':'View Schedule'} <ArrowUpRight size={13}/></Link></header><div className="oc-home-appointments">{appointments.length?appointments.map((a:any)=><Link to="/schedule" className="oc-home-appt" key={String(a.id)}><time>{fmtTime(a.starts_at)}</time><b>{patientNames[String(a.patient_id)]||(lang==='es'?'Paciente':'Patient')}</b><span>{String(a.appointment_type||'Eye exam')}</span><em>{localized(a.status,lang)}</em></Link>):<div className="oc-home-empty">{lang==='es'?'No hay citas para hoy':'No appointments today'}</div>}</div></section>
      <section className="oc-home-card"><header><h2>{lang==='es'?'Volumen de citas':'Appointment Volume'}</h2><span>{lang==='es'?'Últimos 6 meses':'Last 6 Months'}</span></header><div className="oc-home-volume"><svg viewBox="0 0 395 165" preserveAspectRatio="none" role="img" aria-label={lang==='es'?'Tendencia mensual de citas':'Monthly appointment volume trend'}><line x1="24" y1="27" x2="370" y2="27" stroke="#ecebf7" strokeDasharray="4 4"/><line x1="24" y1="80" x2="370" y2="80" stroke="#ecebf7" strokeDasharray="4 4"/><line x1="24" y1="137" x2="370" y2="137" stroke="#ecebf7" strokeDasharray="4 4"/><polygon points={'24,145 '+volPoints+' 369,145'} fill="#b39af5" opacity=".18"/><polyline points={volPoints} fill="none" stroke="#7846e9" strokeWidth="3" strokeLinecap="round"/>{volumes.map((v,j)=><circle key={j} cx={24+j*69} cy={137-110*v/maxVolume} r="4" fill="#794bea" stroke="white" strokeWidth="2"/>)}</svg><div className="oc-home-month-labels">{months.map((m,j)=><span key={j}>{m.toLocaleDateString(lang==='es'?'es-US':'en-US',{month:'short'})}</span>)}</div></div></section>
    </div>
    <div className="oc-home-row oc-home-three">
      <section className="oc-home-card"><header><h2>{lang==='es'?'Órdenes ópticas':'Optical Orders'}</h2><Link to="/optical" aria-label="Open optical orders"><ArrowUpRight size={15}/></Link></header><div className="oc-home-big">{stats.ordersTotal.toLocaleString()} <small>{lang==='es'?'Órdenes recientes':'Recent orders'}</small></div>{[{k:lang==='es'?'Entregadas':'Dispensed',v:opticalDone},{k:lang==='es'?'Listas':'Ready',v:opticalReady},{k:lang==='es'?'En proceso':'In progress',v:opticalPending}].map((item,i)=><div className="oc-home-order" key={i}><span>{item.k}</span><div><i style={{width:String(Math.round(100*item.v/Math.max(1,orders.length)))+'%'}}/></div><b>{item.v}</b></div>)}</section>
      {canSeeBilling?<section className="oc-home-card"><header><h2>{lang==='es'?'Resumen de facturación':'Billing Summary'}</h2><Link to="/billing" aria-label="Open billing"><ArrowUpRight size={15}/></Link></header><div className="oc-home-big">{fmtMoney(collected)} <small>{lang==='es'?'Cobrado este mes':'Collected this month'}</small></div><div className="oc-home-summary"><span>{lang==='es'?'Facturas':'Invoices'}</span><b>{stats.invoiceCount.toLocaleString()}</b></div><div className="oc-home-summary"><span>{lang==='es'?'Facturado (reciente)':'Billed (recent)'}</span><b>{fmtMoney(gross)}</b></div><div className="oc-home-summary"><span>{lang==='es'?'Por cobrar (reciente)':'Outstanding (recent)'}</span><b>{fmtMoney(outstanding)}</b></div></section>:<section className="oc-home-card"><header><h2>{lang==='es'?'Herramientas':'Workspace tools'}</h2></header><div className="oc-home-links"><Link to="/patients">{lang==='es'?'Pacientes':'Patients'}</Link><Link to="/optical">{lang==='es'?'Óptica':'Optical'}</Link><Link to="/timeclock">{lang==='es'?'Registro de tiempo':'Time clock'}</Link></div></section>}
      <section className="oc-home-card"><header><h2>{lang==='es'?'Tareas':'Tasks'}</h2><Link to="/schedule" aria-label="Open schedule"><ArrowUpRight size={15}/></Link></header><div className="oc-home-big">{tasks.reduce((v,t)=>v+t.value,0)} <small>{lang==='es'?'Elementos por revisar':'Items to review'}</small></div><div className="oc-home-tasks">{tasks.map(task=><Link to={task.to} key={task.label}><span>□</span>{task.label}<b>{task.value}</b></Link>)}</div></section>
    </div>
    {canUseCommunications&&<section className="oc-home-card oc-home-communications"><header><h2>{lang==='es'?'Comunicaciones':'Communications'}</h2><Link to="/inbox">{lang==='es'?'Ver bandeja':'View Inbox'} <ArrowUpRight size={14}/></Link></header><div className="oc-home-comm-grid"><Link to="/inbox"><MessageSquareText size={17}/><strong>{stats.conversations}</strong><small>{lang==='es'?'Conversaciones':'Conversations'}</small></Link><Link to="/team-chat"><MessageSquareText size={17}/><strong>{stats.teamMessages}</strong><small>{lang==='es'?'Mensajes de equipo':'Team messages'}</small></Link><Link to="/phone"><CircleDollarSign size={17}/><strong>{lang==='es'?'Teléfono':'Phone'}</strong><small>{lang==='es'?'Llamadas y fax':'Calls and fax'}</small></Link><Link to="/schedule"><CalendarDays size={17}/><strong>{stats.appointments}</strong><small>{lang==='es'?'Citas de hoy':'Appointments today'}</small></Link></div></section>}
    <p className="oc-home-data-notice">{lang==='es'?'Datos reales del consultorio; las métricas de resumen usan solo los registros visibles para tu rol.':'Live practice data. Summary figures use only records visible to your role.'}</p>
  </section>
}


function ReportsPage({session,lang}:{session:Session;lang:'en'|'es'}) {
  const {org,error:orgError,loading:orgLoading} = useOrg(session)
  const [counts,setCounts] = useState<Record<string,number>>({})
  const [error,setError] = useState('')

  const sources = useMemo(()=>{
    const all=[
      [lang==='es'?'Pacientes':'Patients','patients'],
      [lang==='es'?'Citas':'Appointments','appointments'],
      [lang==='es'?'Registros clínicos':'Clinical records','clinical_records'],
      [lang==='es'?'Órdenes ópticas':'Optical orders','optical_orders'],
      [lang==='es'?'Reclamaciones':'Claims','insurance_claims'],
      [lang==='es'?'Facturas':'Invoices','invoices'],
      [lang==='es'?'Pagos':'Payments','payments'],
      [lang==='es'?'Mensajes':'Messages','communication_messages'],
      [lang==='es'?'Tickets de soporte':'Support tickets','support_tickets'],
    ] as const
    return all.filter(([,table])=>{
      if(table==='clinical_records')return ['owner','admin','manager','provider'].includes(org?.role||'')
      if(table==='communication_messages')return ['owner','admin','manager','provider','staff'].includes(org?.role||'')
      return true
    })
  },[lang,org?.role])

  useEffect(()=>{
    if(!org)return
    ;(async()=>{
      const results=await Promise.all(sources.map(async([label,table])=>{
        const r=await supabase.from(table).select('id',{count:'exact',head:true}).eq('organization_id',org.organizationId)
        return [label,r.count||0,r.error?.message||''] as const
      }))
      const bad=results.find(x=>x[2])
      if(bad)setError(bad[2])
      setCounts(Object.fromEntries(results.map(([label,count])=>[label,count])))
    })()
  },[org?.organizationId,sources])

  return <section className="page"><div className="page-head"><div><span className="date-kicker">{lang==='es'?'REPORTES EN VIVO':'LIVE REPORTING'}</span><h1>{lang==='es'?'Reportes':'Reports'}</h1><p>{lang==='es'?'Conteos actuales de registros en los flujos principales de Oculivo.':'Current record counts across core Oculivo workflows.'}</p></div></div>
    {orgLoading?<div className="live-loading">{lang==='es'?'Cargando reportes…':'Loading reports…'}</div>:orgError?<ErrorBox message={orgError} lang={lang}/>:error?<ErrorBox message={error} lang={lang}/>:<>
      <div className="oc-report-summary" aria-label={lang==='es'?'Registros por módulo':'Records by module'}>
        {sources.map(([label,table])=><article className="oc-report-item" key={table}>
          <span>{label}</span>
          <strong>{(counts[label]??0).toLocaleString()}</strong>
          <div className="oc-report-track" role="img" aria-label={lang==='es'?('Registros: '+(counts[label]??0)):('Records: '+(counts[label]??0))}>
            <span style={{width:((counts[label]??0)/Math.max(1,...sources.map(([sourceLabel])=>counts[sourceLabel]??0))*100)+'%'}}/>
          </div>
        </article>)}
      </div>
      <p className="oc-report-note">{lang==='es'?'Los gráficos comparan el número actual de registros visibles en cada módulo, no los ingresos ni las tendencias históricas.':'Bars compare live record counts across modules, not revenue or historical trends.'}</p>
    </>}
  </section>
}
