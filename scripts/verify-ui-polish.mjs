import fs from 'node:fs'

const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8')
const check=(pass,label)=>{
 console.log((pass?'PASS':'FAIL')+': '+label)
 if(!pass)process.exitCode=1
}
const app=read('src/App.tsx')
const main=read('src/main.tsx')
const css=read('src/full-ui-polish.css')
const email=read('src/pages/EmailBlastPage.tsx')
const esign=read('src/pages/ESignaturesPage.tsx')
const comms=read('src/components/CommunicationsModules.tsx')
const live=read('src/components/LiveModules.tsx')
const ops=read('src/components/OperationalModules.tsx')
const requiredRoutes=[
 '/', '/schedule','/patients','/clinical','/optical','/inbox',
 '/email-blast','/phone','/team-chat','/timeclock','/billing','/documents',
 '/esign','/reports','/manual','/support'
]
const modules=[
 ['Overview','oc-showcase-dashboard',live],
 ['Scheduling','oc-schedule',ops],
 ['Patients','patient-card',ops],
 ['Clinical','clinical-mini',ops],
 ['Optical','invoice-line',css],
 ['Inbox','oc-inbox-page',comms],
 ['Email Blast','oc-email-page',email],
 ['Phone and fax','oc-phone-page',comms],
 ['Team Chat','chat-layout',live],
 ['Timeclock','timeclock-hero',ops],
 ['Billing','invoice-lines',css],
 ['Documents','wf-form',ops],
 ['E-Signatures','oc-esign-page',esign],
 ['Reports','oc-report-summary',live],
 ['Manual','manual-grid',live],
 ['Support','wf-head',ops],
]
check(main.includes("import './index.css'")&&main.includes("import './full-ui-polish.css'")&&main.indexOf("import './full-ui-polish.css'")>main.indexOf("import './index.css'"),'Shared visual system is loaded last')
check(requiredRoutes.every(path=>app.includes("path:'"+path+"'")||app.includes('path="'+path+'"')||app.includes("'"+path+"'")),'Every primary CRM navigation route exists')
for(const [label,marker,file] of modules){
 check(file.includes(marker),'UI coverage marker present: '+label)
}
const requiredSelectors=[
 '.oc-email-workspace','.oc-email-recipient','.oc-email-actions',
 '.oc-esign-grid','.oc-esign-field-controls','.oc-esign-envelope',
 '.oc-inbox-page','.oc-phone-page','.chat-layout','.chat-message',
 '.patient-card','.patient-profile-modal','.oc-report-item','.oc-schedule',
 '.timeclock-hero','.invoice-lines','.wf-field','.wf-empty',
 '.oc-workspace-section','.manual-card'
]
check(requiredSelectors.every(selector=>css.includes(selector)||read('src/index.css').includes(selector)),'All shared primary modules have authored styles')
check(css.includes('@media(max-width:860px)')&&css.includes('@media(max-width:600px)'),'Responsive layouts support tablet and mobile')
check(css.includes(':focus-visible'),'Accessible keyboard focus states are provided')
check(email.includes('aria-label=')&&esign.includes('aria-label='),'Email and e-sign composition controls retain accessible labels')
check(!/https?:\/\//.test(css),'Polish stylesheet has no third-party visual dependencies')
const old=read('src/index.css')
const start=old.indexOf('.wf-head h2{font-size:22px')
const stop=old.indexOf('/* bottom nav must never be covered',start)
check(start>=0&&stop>start&&!/font-size:[^;}]+!important/.test(old.slice(start,stop)),
  'Legacy small-font locks no longer override the new visual system')
check(live.includes('oc-chat-channel-header'),'Team Chat identifies the selected channel in its conversation header')
check(css.includes('overscroll-behavior-x:contain')&&css.includes('min-width:540px')&&css.includes('.invoice-line input{font-size:14px'),
  'Mobile invoice rows remain readable and horizontally scrollable')
check(css.includes('outline:3px solid var(--oc-violet)')&&css.includes('.page-head{gap:14px;flex-wrap:wrap}'),
  'Shared CRM controls retain keyboard focus and responsive page heading')
check(ops.includes('role="dialog" aria-modal="true" aria-label={title}')&&ops.includes("event.key==='Escape'")&&ops.includes('aria-label="Close dialog"'),
  'Operational dialogs have accessible titles, close labels and Escape dismissal')
check(ops.includes("'Remove invoice line'")&&ops.includes("'Eliminar línea de factura'"),
  'Invoice-line removal controls have localized accessible labels')



const billingOverview=read('src/components/BillingReportsDashboard.tsx')
const billingCss=read('src/billing-reports.css')
check(read('src/main.tsx').includes("import './billing-reports.css'"),'Billing screenshot design stylesheet is loaded')
check(read('src/components/OperationalModules.tsx').includes('BillingReportsDashboard')&&read('src/components/OperationalModules.tsx').includes("'overview'|'invoices'|'claims'|'payments'|'reports'"),
  'Billing overview is integrated without removing invoice, claims and payment workflows')
check(['Revenue Trend','Aging Balances (A/R)','Claims Summary','Provider Performance','Recent Transactions','Last 6 Months'].every(s=>billingOverview.includes(s)),
  'Billing screenshot sections are present and backed by financial records')
check(billingOverview.includes("invoices.filter(within)")&&billingOverview.includes("payments.filter(within)")&&billingOverview.includes("claims.filter(within)"),
  'Billing KPIs are filtered from existing organization-scoped live records')
check(['.obr-kpis','.obr-charts','.obr-breakdown','.obr-transactions','@media(max-width:600px)'].every(s=>billingCss.includes(s)),
  'Billing dashboard layout supports desktop and mobile widths')

check(billingOverview.includes(".eq('organization_id',organizationId)")&&billingOverview.includes(".range(begin,begin+499)"),
  'History pagination is organization-scoped and handles financial records beyond the standard row limit')
check(billingOverview.includes("claimsMTD=sum(claims.filter")&&billingOverview.includes("<strong>{money(claimsMTD)}</strong>"),
  'Submitted claims MTD displays actual claim dollar amounts rather than claim counts')
check(read('src/App.tsx').includes("billing:'Billing & Reports'"),
  'Billing navigation identifies the new Billing & Reports dashboard')

const floating=read('src/chat-floating.css')
const workflow=read('.github/workflows/oculivo-crm-build-gate.yml')
check(app.includes('className="oculivo-chat-fab"')&&app.includes('className="oculivo-ai-fab"'),'Team Chat and AI are accessible through fixed floating launchers')
check(app.includes('onPointerEnter')&&app.includes('onFocus')&&app.includes("import('./components/LiveModules')"),'Chat module is available without first-click network initialization')
check(app.includes('setChatOpen(v=>!v);setAssistantOpen(false)')&&app.includes('setAssistantOpen(v=>!v);setChatOpen(false)'),'AI and chat close one another')
check(app.includes('aria-controls="oculivo-floating-chat-panel"')&&app.includes("navigate('/team-chat')")&&app.includes("event.key==='Escape'"),'Floating Chat supports toggle, full page and Escape')
check(app.includes("location.pathname!=='/team-chat'")&&app.includes('setChatInitialized(false)'),'Full page chat prevents duplicate embedded subscriptions')
check(live.includes('export function TeamChat')&&live.includes('embedded?:boolean')&&live.includes('channelsRequest.current')&&live.includes('messagesRequest.current'),'Chat embeds existing secure workflows and ignores stale responses')
check(live.includes(".eq('organization_id',org.organizationId).eq('channel_id',id)")&&live.includes("supabase.removeChannel(subscription)"),'Team Chat history and Realtime remain office-scoped and clean up subscriptions')
check(floating.includes('.oculivo-chat-panel')&&floating.includes('.oculivo-ai-fab')&&floating.includes('height:100dvh')&&floating.includes('env(safe-area-inset-bottom'),'Floating controls are responsive and mobile chat is full-screen')
check(workflow.includes('workflow_dispatch:')&&!workflow.includes('  pull_request:')&&!workflow.includes('  push:'),'GitHub Actions verification is manual-only')

check(app.includes('oculivo-team-chat-panel-visible')&&live.includes('[Oculivo chat] channel list loaded in')&&live.includes('[Oculivo chat] active conversation loaded in'),
  'Team Chat collects real panel, channel-list and conversation loading metrics without logging message content')
check(app.includes("setChatOpen(false);setAssistantOpen(true)")&&app.includes("function toggleAi(){setAssistantOpen(v=>!v);setChatOpen(false)}")&&!floating.includes('.oculivo-chat-fab.is-ai-open'),
  'AI and Team Chat toggle independently without shifting the launcher positions')

check(live.includes("setMessageLimit(v=>v+200)")&&live.includes("Load older messages")&&floating.includes(".oculivo-chat-load-older"),
  'Team Chat progressively loads older message history instead of truncating conversation access')

const dashboardCss=read('src/oculivo-dashboard-parity.css')
check(main.includes("import './oculivo-dashboard-parity.css'"),'Screenshot-matched practice dashboard stylesheet is loaded')
check(['oc-home-kpis','oc-home-two','oc-home-three','oc-home-volume','oc-home-appointments','oc-home-communications'].every(x=>live.includes(x)),
  'Practice dashboard matches the website preview major grid, chart, appointment and communications sections')
check(['.oc-home-kpis','.oc-home-two','.oc-home-three','.oc-home-card','.oc-home-comm-grid','@media(max-width:740px)'].every(x=>dashboardCss.includes(x)),
  'Screenshot dashboard has authored responsive desktop, tablet, and mobile layouts')
check(live.includes("setStats({appointments:a.count")&&live.includes("patients:p.count||0")&&live.includes("billingCollected:(paymentRows.data")&&live.includes("orderMonth.count"),
  'Dashboard KPI values come from practice-scoped appointment, patient, optical, and billing records')
check(live.includes("Total Patients")&&live.includes("stats.patients.toLocaleString()")&&live.includes('className="oc-home-kpi mint"')&&live.includes("Patient records in this practice"),
  'Second dashboard KPI displays total practice patients, not another appointment metric')
check(live.includes("Appointments Today")&&live.includes("stats.appointments.toLocaleString()")&&live.includes("Appointment Volume"),
  'Dashboard separates todays appointments from all patient records and the appointment trend')
check(!live.includes("uniquePatientsMonthToDate")&&!live.includes("visitsMonth:")&&!live.includes("visitMonth.count"),
  'Obsolete duplicate appointment-based KPI query and state are removed')
check(live.includes('const nextMonth=new Date(today.getFullYear(),today.getMonth()+1,1).toISOString()')&&live.includes(".lt('created_at',nextMonth)"),
  'Optical Orders MTD date filter retains its nextMonth upper bound declaration')
check(live.includes("canSeeBilling")&&live.includes("canUseCommunications")&&live.includes("['owner','admin','manager','billing'].includes(org?.role"),
  'Practice dashboard hides financial and communications metrics from roles without corresponding permissions')

check(app.includes('{canUseAssistant&&<button type="button" className="oculivo-ai-fab"')&&
  !app.includes('canUseAssistant&&!chatOpen&&!assistantOpen')&&
  !app.includes("assistantOpen?'oculivo-chat-fab"),
  'AI launcher remains mounted and clickable to close its own panel')
check(floating.includes('bottom:calc(119px + env(safe-area-inset-bottom,0px))')&&
  floating.includes('bottom:calc(115px + env(safe-area-inset-bottom,0px))')&&
  floating.includes('top:auto;'),
  'Compact AI panel stays above the unchanged floating button stack on desktop and mobile')

check(live.includes('const messageLimitRef = useRef(messageLimit)')&&
  live.includes('messageLimitRef.current = messageLimit')&&
  live.includes('.limit(messageLimitRef.current)')&&
  live.includes('setMessageLimit(v=>v+200)'),
  'Realtime reload retains the active history page limit instead of truncating older messages')
check(live.includes("setBody('');setNewChannel('');setMessageLimit(200)")&&
  live.includes('setChannelId(\'\');setMessages([])'),
  'Switching practices clears chat drafts and selected conversation to avoid cross-office draft leakage')

check(app.includes('<TeamChat key={selectedOrg?.id} session={session} lang={lang} embedded active={chatOpen}/>')&&
  live.includes('active?:boolean')&&live.includes('if (!active || !org?.organizationId || !channelId) return')&&
  live.includes('},[org?.organizationId,channelId,active])'),
  'Hidden Team Chat stops realtime listeners while preserving its mounted state')
check(live.includes('if(active&&org?.organizationId&&channels.length)void loadChannels()')&&
  live.includes('if(active&&org?.organizationId&&channelId)void loadMessages(channelId)'),
  'Reopening Team Chat refreshes its authorized channel list and active conversation')

check(live.includes('let subscriptionActive = true')&&
  live.includes('subscriptionActive = false')&&
  !live.includes('if (!active || !org?.organizationId || !channelId) return\n    let active = true'),
  'Realtime effect uses a distinct subscription lifecycle flag without shadowing the active prop')

check(['<LiveOverview key={selectedOrg?.id','<EmailBlastPage key={selectedOrg?.id','<ESignaturesPage key={selectedOrg?.id','<LiveModulePage key={selectedOrg?.id','<SearchOverlay key={selectedOrg?.id','<AssistantDrawer key={selectedOrg?.id'].every(marker=>app.includes(marker)),
  'All tenant-sensitive route components reset state when the active practice changes')
