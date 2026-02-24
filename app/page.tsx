'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import { KnowledgeBaseUpload } from '@/components/KnowledgeBaseUpload'
import { cn } from '@/lib/utils'
import { generateUUID } from '@/lib/utils'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import {
  FiHome,
  FiFileText,
  FiBookOpen,
  FiCalendar,
  FiBarChart2,
  FiChevronRight,
  FiCheck,
  FiClock,
  FiAlertCircle,
  FiSend,
  FiUpload,
  FiUser,
  FiMenu,
  FiX,
  FiRefreshCw,
  FiChevronDown,
  FiChevronUp,
  FiInfo,
  FiActivity,
  FiTarget,
  FiAward,
} from 'react-icons/fi'

// ==================== CONSTANTS ====================

const RAG_ID = '699dbe55e9e49857cb7a3452'

const AGENT_IDS = {
  COORDINATOR: '699dbeb76a096c5237b8b13b',
  DOCUMENT: '699dbe668f70598787367963',
  POLICY: '699dbe7491aff1b6cbdfec0d',
  MEETING: '699dbea491aff1b6cbdfec13',
  PROGRESS: '699dbe92312228fd8d64d878',
} as const

const AGENTS_INFO = [
  { id: AGENT_IDS.COORDINATOR, name: 'Onboarding Coordinator', purpose: 'Orchestrates the overall onboarding workflow' },
  { id: AGENT_IDS.DOCUMENT, name: 'Document Collection', purpose: 'Guides document submission and validation' },
  { id: AGENT_IDS.POLICY, name: 'Policy Advisor', purpose: 'Answers policy questions from knowledge base' },
  { id: AGENT_IDS.MEETING, name: 'Meeting Scheduler', purpose: 'Schedules introductory meetings via Google Calendar' },
  { id: AGENT_IDS.PROGRESS, name: 'Progress Tracker', purpose: 'Tracks overall onboarding completion' },
]

type Screen = 'dashboard' | 'documents' | 'policy' | 'meetings' | 'progress'

// ==================== TYPES ====================

interface PhaseOverview {
  phase_name?: string
  status?: string
  completion_percentage?: number
  summary?: string
}

interface CoordinatorResponse {
  current_phase?: string
  phase_status?: string
  phases_overview?: PhaseOverview[]
  next_action?: string
  welcome_message?: string
  message?: string
}

interface DocumentStatus {
  name?: string
  status?: string
  notes?: string
}

interface DocumentResponse {
  current_document?: string
  document_explanation?: string
  documents_status?: DocumentStatus[]
  next_steps?: string
  completion_percentage?: number
  message?: string
}

interface PolicyResponse {
  answer?: string
  policy_topic?: string
  key_points?: string[]
  related_topics?: string[]
  source_reference?: string
  message?: string
}

interface ScheduledMeeting {
  team_member?: string
  role?: string
  date?: string
  time?: string
  duration?: string
  status?: string
  meeting_link?: string
}

interface MeetingResponse {
  scheduled_meetings?: ScheduledMeeting[]
  available_slots?: string[]
  next_steps?: string
  message?: string
}

interface ProgressPhaseItem {
  item_name?: string
  status?: string
  notes?: string
}

interface ProgressPhase {
  phase_name?: string
  completion_percentage?: number
  items?: ProgressPhaseItem[]
}

interface ProgressResponse {
  employee_name?: string
  department?: string
  start_date?: string
  overall_completion?: number
  phases?: ProgressPhase[]
  alerts?: string[]
  recommendations?: string[]
  message?: string
}

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  data?: PolicyResponse
}

// ==================== SAMPLE DATA ====================

const SAMPLE_COORDINATOR: CoordinatorResponse = {
  current_phase: 'Document Collection',
  phase_status: 'In Progress',
  phases_overview: [
    { phase_name: 'Document Collection', status: 'in_progress', completion_percentage: 60, summary: '3 of 5 documents submitted and verified' },
    { phase_name: 'Policy Review', status: 'pending', completion_percentage: 0, summary: 'Awaiting document completion' },
    { phase_name: 'Team Introductions', status: 'pending', completion_percentage: 0, summary: '4 meetings to be scheduled' },
  ],
  next_action: 'Submit your tax forms (W-4) to proceed',
  welcome_message: 'Welcome to the team, Sarah! Let us guide you through your onboarding journey.',
  message: 'Your onboarding is progressing well. Focus on completing your remaining documents.',
}

const SAMPLE_DOCUMENTS: DocumentResponse = {
  current_document: 'W-4 Tax Withholding Form',
  document_explanation: 'The W-4 form determines how much federal income tax your employer withholds from your paycheck. Fill out all sections including your filing status and any additional withholding amounts.',
  documents_status: [
    { name: 'Government-issued ID', status: 'verified', notes: 'Passport verified successfully' },
    { name: 'Social Security Card', status: 'verified', notes: 'SSN confirmed' },
    { name: 'I-9 Employment Eligibility', status: 'uploaded', notes: 'Under HR review' },
    { name: 'W-4 Tax Withholding', status: 'pending', notes: 'Required for payroll setup' },
    { name: 'Direct Deposit Authorization', status: 'pending', notes: 'Bank details needed' },
  ],
  next_steps: 'Please download and fill out the W-4 form, then upload the completed version.',
  completion_percentage: 60,
  message: 'You are making great progress! 3 out of 5 documents have been submitted.',
}

const SAMPLE_POLICY: PolicyResponse = {
  answer: 'Our PTO policy provides **15 days** of paid time off per year for new employees, accruing at **1.25 days per month**. After 3 years, this increases to 20 days.\n\n### Key Points:\n- PTO requests should be submitted at least **2 weeks** in advance\n- Unused PTO can roll over up to **5 days** to the next year\n- Manager approval is required for requests exceeding 3 consecutive days\n\n### Holidays:\nIn addition to PTO, all employees receive **10 paid company holidays** per year.',
  policy_topic: 'Paid Time Off (PTO)',
  key_points: ['15 days PTO for new hires', 'Accrues at 1.25 days/month', '2-week advance notice required', 'Up to 5 days rollover', '10 paid company holidays'],
  related_topics: ['Sick Leave Policy', 'Remote Work Guidelines', 'Parental Leave'],
  source_reference: 'Employee Handbook v2024, Section 4.2',
  message: 'Here is the information about our PTO policy.',
}

const SAMPLE_MEETINGS: MeetingResponse = {
  scheduled_meetings: [
    { team_member: 'Alex Rivera', role: 'Engineering Manager', date: '2024-02-05', time: '10:00 AM', duration: '30 min', status: 'confirmed', meeting_link: 'https://meet.google.com/abc-defg-hij' },
    { team_member: 'Priya Patel', role: 'Team Lead', date: '2024-02-05', time: '2:00 PM', duration: '45 min', status: 'confirmed', meeting_link: 'https://meet.google.com/klm-nopq-rst' },
    { team_member: 'Jordan Kim', role: 'Buddy/Mentor', date: '2024-02-06', time: '11:00 AM', duration: '60 min', status: 'pending', meeting_link: '' },
    { team_member: 'HR Team', role: 'Benefits Orientation', date: '2024-02-07', time: '9:00 AM', duration: '90 min', status: 'pending', meeting_link: '' },
  ],
  available_slots: ['Feb 5, 3:30 PM - 5:00 PM', 'Feb 6, 9:00 AM - 10:00 AM', 'Feb 7, 1:00 PM - 3:00 PM'],
  next_steps: 'Confirm your availability for the pending meetings with Jordan Kim and HR Team.',
  message: 'I have scheduled 2 meetings and have 2 more pending confirmation.',
}

const SAMPLE_PROGRESS: ProgressResponse = {
  employee_name: 'Sarah Johnson',
  department: 'Engineering',
  start_date: '2024-02-03',
  overall_completion: 45,
  phases: [
    {
      phase_name: 'Document Collection',
      completion_percentage: 60,
      items: [
        { item_name: 'Government ID', status: 'complete', notes: 'Verified' },
        { item_name: 'Social Security Card', status: 'complete', notes: 'Verified' },
        { item_name: 'I-9 Form', status: 'in_review', notes: 'Under HR review' },
        { item_name: 'W-4 Form', status: 'pending', notes: 'Not submitted' },
        { item_name: 'Direct Deposit', status: 'pending', notes: 'Not submitted' },
      ],
    },
    {
      phase_name: 'Policy Review',
      completion_percentage: 30,
      items: [
        { item_name: 'PTO Policy', status: 'acknowledged', notes: 'Read and accepted' },
        { item_name: 'Code of Conduct', status: 'pending', notes: 'Not started' },
        { item_name: 'Remote Work Policy', status: 'pending', notes: 'Not started' },
        { item_name: 'Benefits Overview', status: 'pending', notes: 'Not started' },
      ],
    },
    {
      phase_name: 'Team Introductions',
      completion_percentage: 25,
      items: [
        { item_name: 'Manager Meet', status: 'scheduled', notes: 'Feb 5, 10:00 AM' },
        { item_name: 'Team Lead Meet', status: 'scheduled', notes: 'Feb 5, 2:00 PM' },
        { item_name: 'Buddy Introduction', status: 'pending', notes: 'Not scheduled' },
        { item_name: 'HR Orientation', status: 'pending', notes: 'Not scheduled' },
      ],
    },
  ],
  alerts: ['W-4 form is overdue - please submit within 2 business days', 'Benefits enrollment deadline: February 15, 2024'],
  recommendations: ['Complete remaining documents before scheduling additional meetings', 'Review the Code of Conduct and Remote Work Policy this week', 'Reach out to your buddy Jordan Kim for a casual introduction'],
  message: 'Onboarding is 45% complete. Focus on document submission to unlock the next phases.',
}

// ==================== HELPERS ====================

function parseAgentResponse<T>(result: any): T | null {
  if (!result?.success) return null
  let data = result?.response?.result
  if (typeof data === 'string') {
    try { data = JSON.parse(data) } catch { return null }
  }
  return data as T
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function getStatusColor(status?: string): string {
  const s = (status ?? '').toLowerCase()
  if (s === 'verified' || s === 'complete' || s === 'confirmed' || s === 'acknowledged') return 'bg-green-100 text-green-800 border-green-200'
  if (s === 'uploaded' || s === 'in_review' || s === 'in_progress' || s === 'scheduled') return 'bg-amber-100 text-amber-800 border-amber-200'
  if (s === 'pending' || s === 'not_started') return 'bg-gray-100 text-gray-600 border-gray-200'
  if (s === 'issue' || s === 'overdue' || s === 'failed') return 'bg-red-100 text-red-800 border-red-200'
  return 'bg-secondary text-secondary-foreground'
}

function getStatusIcon(status?: string) {
  const s = (status ?? '').toLowerCase()
  if (s === 'verified' || s === 'complete' || s === 'confirmed' || s === 'acknowledged') return <FiCheck className="h-3.5 w-3.5" />
  if (s === 'uploaded' || s === 'in_review' || s === 'in_progress' || s === 'scheduled') return <FiClock className="h-3.5 w-3.5" />
  if (s === 'issue' || s === 'overdue' || s === 'failed') return <FiAlertCircle className="h-3.5 w-3.5" />
  return <FiClock className="h-3.5 w-3.5 opacity-40" />
}

// ==================== ERROR BOUNDARY ====================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ==================== LOADING SKELETON ====================

function LoadingSkeleton({ lines = 4 }: { lines?: number }) {
  return (
    <div className="space-y-3 p-4">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className={cn('h-4 rounded', i === 0 ? 'w-3/4' : i === lines - 1 ? 'w-1/2' : 'w-full')} />
      ))}
    </div>
  )
}

// ==================== CIRCULAR PROGRESS ====================

function CircularProgress({ value, size = 80, label }: { value: number; size?: number; label?: string }) {
  const radius = (size - 8) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (Math.min(Math.max(value, 0), 100) / 100) * circumference

  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="hsl(var(--muted))" strokeWidth="6" />
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="hsl(var(--primary))" strokeWidth="6" strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round" className="transition-all duration-700 ease-out" />
      </svg>
      <span className="text-lg font-semibold font-serif" style={{ marginTop: -size / 2 - 10, position: 'relative' }}>{value}%</span>
      {label && <span className="text-xs text-muted-foreground mt-2">{label}</span>}
    </div>
  )
}

// ==================== SIDEBAR NAV ====================

const NAV_ITEMS: { key: Screen; label: string; icon: React.ReactNode }[] = [
  { key: 'dashboard', label: 'Onboarding Journey', icon: <FiHome className="h-5 w-5" /> },
  { key: 'documents', label: 'Documents', icon: <FiFileText className="h-5 w-5" /> },
  { key: 'policy', label: 'Policy Q&A', icon: <FiBookOpen className="h-5 w-5" /> },
  { key: 'meetings', label: 'Meetings', icon: <FiCalendar className="h-5 w-5" /> },
  { key: 'progress', label: 'HR Progress', icon: <FiBarChart2 className="h-5 w-5" /> },
]

function SidebarNav({ activeScreen, onNavigate, sidebarOpen, onToggleSidebar }: {
  activeScreen: Screen
  onNavigate: (s: Screen) => void
  sidebarOpen: boolean
  onToggleSidebar: () => void
}) {
  return (
    <>
      <div className={cn('fixed inset-y-0 left-0 z-40 flex flex-col bg-card border-r border-border/30 transition-all duration-300', sidebarOpen ? 'w-64' : 'w-0 md:w-16', 'overflow-hidden')}>
        <div className="flex items-center gap-3 px-4 py-5 border-b border-border/20">
          <div className="flex-shrink-0 h-9 w-9 rounded-lg bg-primary flex items-center justify-center">
            <FiAward className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className={cn('transition-opacity duration-200', sidebarOpen ? 'opacity-100' : 'opacity-0 md:hidden')}>
            <h1 className="font-serif font-semibold text-base tracking-wide text-foreground whitespace-nowrap">HR Onboarding</h1>
            <p className="text-xs text-muted-foreground whitespace-nowrap">Assistant</p>
          </div>
        </div>
        <nav className="flex-1 py-4 space-y-1 px-2">
          {NAV_ITEMS.map((item) => (
            <button key={item.key} onClick={() => { onNavigate(item.key); if (window.innerWidth < 768) onToggleSidebar() }} className={cn('w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200', activeScreen === item.key ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-secondary hover:text-foreground')}>
              <span className="flex-shrink-0">{item.icon}</span>
              <span className={cn('transition-opacity duration-200 whitespace-nowrap', sidebarOpen ? 'opacity-100' : 'opacity-0 md:hidden')}>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className={cn('px-3 py-4 border-t border-border/20', !sidebarOpen && 'md:hidden')}>
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground mb-2 font-medium">Powered by</p>
          <p className="text-xs text-muted-foreground">5 AI Agents</p>
        </div>
      </div>
      {sidebarOpen && <div className="fixed inset-0 bg-black/20 z-30 md:hidden" onClick={onToggleSidebar} />}
    </>
  )
}

// ==================== AGENT STATUS BAR ====================

function AgentStatusBar({ activeAgentId }: { activeAgentId: string | null }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <Card className="border-border/30">
      <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-between px-4 py-3 text-left">
        <div className="flex items-center gap-2">
          <FiActivity className="h-4 w-4 text-primary" />
          <span className="text-sm font-medium">AI Agents</span>
          {activeAgentId && <span className="flex items-center gap-1 text-xs text-accent-foreground bg-accent/20 px-2 py-0.5 rounded-full"><span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />Processing</span>}
        </div>
        {expanded ? <FiChevronUp className="h-4 w-4 text-muted-foreground" /> : <FiChevronDown className="h-4 w-4 text-muted-foreground" />}
      </button>
      {expanded && (
        <CardContent className="pt-0 pb-3 px-4">
          <div className="space-y-2">
            {AGENTS_INFO.map((agent) => (
              <div key={agent.id} className={cn('flex items-center justify-between py-1.5 px-2 rounded text-xs', activeAgentId === agent.id ? 'bg-primary/10' : '')}>
                <div className="flex items-center gap-2">
                  <span className={cn('h-2 w-2 rounded-full', activeAgentId === agent.id ? 'bg-accent animate-pulse' : 'bg-muted-foreground/30')} />
                  <span className="font-medium">{agent.name}</span>
                </div>
                <span className="text-muted-foreground">{agent.purpose.slice(0, 40)}...</span>
              </div>
            ))}
          </div>
        </CardContent>
      )}
    </Card>
  )
}

// ==================== SCREEN 1: DASHBOARD ====================

function DashboardScreen({ employeeName, employeeRole, sampleData, sessionId, activeAgentId, setActiveAgentId }: {
  employeeName: string
  employeeRole: string
  sampleData: boolean
  sessionId: string
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
}) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<CoordinatorResponse | null>(null)

  const displayData = sampleData ? SAMPLE_COORDINATOR : data
  const phases = Array.isArray(displayData?.phases_overview) ? displayData.phases_overview : []

  const handleStartOnboarding = async () => {
    setLoading(true)
    setError(null)
    setActiveAgentId(AGENT_IDS.COORDINATOR)
    try {
      const message = `Start onboarding process for ${employeeName || 'new employee'}${employeeRole ? `, joining as ${employeeRole}` : ''}. Provide a welcome message, current phase status, and overview of all onboarding phases.`
      const result = await callAIAgent(message, AGENT_IDS.COORDINATOR, { session_id: sessionId })
      const parsed = parseAgentResponse<CoordinatorResponse>(result)
      if (parsed) {
        setData(parsed)
      } else {
        setError(result?.error || 'Failed to start onboarding. Please try again.')
      }
    } catch {
      setError('Network error. Please check your connection and try again.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  const phaseIcons = [<FiFileText key="d" className="h-5 w-5" />, <FiBookOpen key="p" className="h-5 w-5" />, <FiCalendar key="m" className="h-5 w-5" />]

  return (
    <div className="space-y-6">
      <Card className="border-border/30 bg-gradient-to-br from-primary/5 to-accent/5">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl font-semibold tracking-wide mb-1">
                {displayData?.welcome_message || `Welcome${employeeName ? `, ${employeeName}` : ''}!`}
              </h2>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {displayData?.message || 'Start your onboarding journey to complete all required steps for a smooth first week.'}
              </p>
            </div>
            {displayData?.current_phase && (
              <Badge variant="secondary" className="self-start px-3 py-1.5 text-sm font-medium">
                Phase: {displayData.current_phase}
              </Badge>
            )}
          </div>
          {!displayData && !loading && (
            <div className="mt-6">
              <Button onClick={handleStartOnboarding} size="lg" className="font-medium">
                <FiTarget className="mr-2 h-4 w-4" />
                Start Onboarding
              </Button>
            </div>
          )}
          {loading && (
            <div className="mt-6 flex items-center gap-2 text-sm text-muted-foreground">
              <FiRefreshCw className="h-4 w-4 animate-spin" />
              Initializing your onboarding journey...
            </div>
          )}
          {error && (
            <div className="mt-4 p-3 rounded-lg bg-destructive/10 text-destructive text-sm flex items-center gap-2">
              <FiAlertCircle className="h-4 w-4 flex-shrink-0" />
              {error}
              <Button variant="ghost" size="sm" onClick={handleStartOnboarding} className="ml-auto text-destructive">Retry</Button>
            </div>
          )}
        </CardContent>
      </Card>

      {displayData?.next_action && (
        <Card className="border-accent/30 bg-accent/5">
          <CardContent className="p-4 flex items-start gap-3">
            <FiInfo className="h-5 w-5 text-accent flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium mb-0.5">Next Action</p>
              <p className="text-sm text-muted-foreground">{displayData.next_action}</p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {phases.length > 0 ? phases.map((phase, idx) => (
          <Card key={idx} className="border-border/30 hover:shadow-md transition-shadow duration-300">
            <CardContent className="p-5">
              <div className="flex items-start justify-between mb-4">
                <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                  {phaseIcons[idx] || <FiTarget className="h-5 w-5" />}
                </div>
                <Badge variant="outline" className={cn('text-xs', getStatusColor(phase?.status))}>
                  {getStatusIcon(phase?.status)}
                  <span className="ml-1">{phase?.status ?? 'pending'}</span>
                </Badge>
              </div>
              <h3 className="font-serif font-semibold text-base mb-1">{phase?.phase_name ?? 'Phase'}</h3>
              <p className="text-xs text-muted-foreground mb-3 leading-relaxed">{phase?.summary ?? ''}</p>
              <Progress value={phase?.completion_percentage ?? 0} className="h-2" />
              <p className="text-xs text-muted-foreground mt-1.5">{phase?.completion_percentage ?? 0}% complete</p>
            </CardContent>
          </Card>
        )) : (
          [
            { name: 'Document Collection', desc: 'Submit required employment forms and identification documents' },
            { name: 'Policy Review', desc: 'Review and acknowledge company policies and guidelines' },
            { name: 'Team Introductions', desc: 'Schedule and attend meetings with your team members' },
          ].map((phase, idx) => (
            <Card key={idx} className="border-border/30 border-dashed">
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-4">
                  <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">{phaseIcons[idx]}</div>
                  <Badge variant="outline" className="text-xs text-muted-foreground">Not started</Badge>
                </div>
                <h3 className="font-serif font-semibold text-base mb-1">{phase.name}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{phase.desc}</p>
                <Progress value={0} className="h-2 mt-3" />
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {displayData?.phase_status && (
        <Card className="border-border/30">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <FiActivity className="h-4 w-4" />
              Current Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{displayData.phase_status}</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ==================== SCREEN 2: DOCUMENTS ====================

function DocumentsScreen({ employeeName, sampleData, sessionId, activeAgentId, setActiveAgentId }: {
  employeeName: string
  sampleData: boolean
  sessionId: string
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
}) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<DocumentResponse | null>(null)
  const [uploadStatus, setUploadStatus] = useState<string | null>(null)
  const [selectedDoc, setSelectedDoc] = useState<number>(0)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const displayData = sampleData ? SAMPLE_DOCUMENTS : data
  const docs = Array.isArray(displayData?.documents_status) ? displayData.documents_status : []
  const completion = displayData?.completion_percentage ?? 0

  const fetchDocumentGuidance = async () => {
    setLoading(true)
    setError(null)
    setActiveAgentId(AGENT_IDS.DOCUMENT)
    try {
      const message = `List all required onboarding documents for ${employeeName || 'the new employee'} and provide the current status of each. Explain what document is needed next.`
      const result = await callAIAgent(message, AGENT_IDS.DOCUMENT, { session_id: sessionId })
      const parsed = parseAgentResponse<DocumentResponse>(result)
      if (parsed) {
        setData(parsed)
      } else {
        setError(result?.error || 'Failed to fetch document requirements.')
      }
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadStatus(`Uploading ${file.name}...`)
    try {
      const result = await uploadFiles(file)
      if (result.success) {
        setUploadStatus(`${file.name} uploaded successfully!`)
        setTimeout(() => setUploadStatus(null), 3000)
      } else {
        setUploadStatus(`Upload failed: ${result.error || 'Unknown error'}`)
      }
    } catch {
      setUploadStatus('Upload failed. Please try again.')
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-serif text-xl font-semibold tracking-wide">Document Collection</h2>
          <p className="text-sm text-muted-foreground mt-1">Submit and track your required employment documents</p>
        </div>
        <div className="flex items-center gap-3">
          {completion > 0 && (
            <div className="flex items-center gap-2">
              <Progress value={completion} className="h-2 w-24" />
              <span className="text-sm font-medium">{completion}%</span>
            </div>
          )}
          <Button onClick={fetchDocumentGuidance} disabled={loading} variant="outline" size="sm">
            {loading ? <FiRefreshCw className="mr-2 h-3.5 w-3.5 animate-spin" /> : <FiRefreshCw className="mr-2 h-3.5 w-3.5" />}
            {data ? 'Refresh' : 'Load Documents'}
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm flex items-center gap-2">
          <FiAlertCircle className="h-4 w-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {loading && <LoadingSkeleton lines={5} />}

      {!loading && docs.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <Card className="border-border/30">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Required Documents</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-[360px]">
                  {docs.map((doc, idx) => (
                    <button key={idx} onClick={() => setSelectedDoc(idx)} className={cn('w-full flex items-center gap-3 px-4 py-3 border-b border-border/10 text-left transition-colors', selectedDoc === idx ? 'bg-primary/5' : 'hover:bg-secondary/50')}>
                      <div className={cn('flex-shrink-0 h-8 w-8 rounded-full flex items-center justify-center text-xs font-medium', getStatusColor(doc?.status))}>
                        {getStatusIcon(doc?.status)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{doc?.name ?? `Document ${idx + 1}`}</p>
                        <p className="text-xs text-muted-foreground capitalize">{doc?.status ?? 'pending'}</p>
                      </div>
                      {selectedDoc === idx && <FiChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />}
                    </button>
                  ))}
                </ScrollArea>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-2 space-y-4">
            {docs[selectedDoc] && (
              <Card className="border-border/30">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="font-serif text-lg">{docs[selectedDoc]?.name ?? 'Document'}</CardTitle>
                    <Badge variant="outline" className={cn('text-xs', getStatusColor(docs[selectedDoc]?.status))}>
                      {docs[selectedDoc]?.status ?? 'pending'}
                    </Badge>
                  </div>
                  {docs[selectedDoc]?.notes && (
                    <CardDescription>{docs[selectedDoc].notes}</CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  {displayData?.current_document === docs[selectedDoc]?.name && displayData?.document_explanation && (
                    <div className="mb-4 p-3 rounded-lg bg-secondary/50 text-sm">
                      {renderMarkdown(displayData.document_explanation)}
                    </div>
                  )}
                  {(docs[selectedDoc]?.status === 'pending' || docs[selectedDoc]?.status === 'issue') && (
                    <div className="border-2 border-dashed border-border/50 rounded-lg p-6 text-center hover:border-primary/50 transition-colors cursor-pointer" onClick={() => fileInputRef.current?.click()}>
                      <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileUpload} accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" />
                      <FiUpload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                      <p className="text-sm font-medium">Click or drag to upload</p>
                      <p className="text-xs text-muted-foreground mt-1">PDF, DOC, DOCX, JPG, PNG supported</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {uploadStatus && (
              <div className={cn('p-3 rounded-lg text-sm flex items-center gap-2', uploadStatus.includes('successfully') ? 'bg-green-50 text-green-800' : uploadStatus.includes('failed') ? 'bg-destructive/10 text-destructive' : 'bg-accent/10 text-foreground')}>
                {uploadStatus.includes('successfully') ? <FiCheck className="h-4 w-4" /> : uploadStatus.includes('Uploading') ? <FiRefreshCw className="h-4 w-4 animate-spin" /> : <FiAlertCircle className="h-4 w-4" />}
                {uploadStatus}
              </div>
            )}

            {displayData?.next_steps && (
              <Card className="border-accent/30 bg-accent/5">
                <CardContent className="p-4 flex items-start gap-3">
                  <FiInfo className="h-5 w-5 text-accent flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-medium mb-0.5">Next Steps</p>
                    <p className="text-sm text-muted-foreground">{displayData.next_steps}</p>
                  </div>
                </CardContent>
              </Card>
            )}

            {displayData?.message && (
              <p className="text-sm text-muted-foreground px-1">{displayData.message}</p>
            )}
          </div>
        </div>
      )}

      {!loading && docs.length === 0 && !error && (
        <Card className="border-border/30 border-dashed">
          <CardContent className="p-12 text-center">
            <FiFileText className="h-12 w-12 mx-auto text-muted-foreground/40 mb-4" />
            <h3 className="font-serif font-semibold text-lg mb-2">No Documents Loaded</h3>
            <p className="text-sm text-muted-foreground mb-4 max-w-sm mx-auto">Click "Load Documents" to see your required documents and begin uploading.</p>
            <Button onClick={fetchDocumentGuidance} disabled={loading}>
              <FiFileText className="mr-2 h-4 w-4" />
              Load Document Requirements
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ==================== SCREEN 3: POLICY Q&A ====================

function PolicyScreen({ sampleData, sessionId, activeAgentId, setActiveAgentId }: {
  sampleData: boolean
  sessionId: string
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
}) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [acknowledged, setAcknowledged] = useState<Record<string, boolean>>({})
  const chatEndRef = useRef<HTMLDivElement>(null)

  const policyTopics = ['PTO & Leave Policy', 'Benefits & Insurance', 'Code of Conduct', 'Remote Work Guidelines', 'Data Security', 'Expense Reimbursement']

  useEffect(() => {
    if (sampleData && messages.length === 0) {
      setMessages([
        { role: 'user', content: 'What is the PTO policy?' },
        { role: 'assistant', content: SAMPLE_POLICY.answer ?? '', data: SAMPLE_POLICY },
      ])
    }
  }, [sampleData, messages.length])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleAsk = async (question?: string) => {
    const q = question || input.trim()
    if (!q) return
    setInput('')
    setMessages(prev => [...prev, { role: 'user', content: q }])
    setLoading(true)
    setError(null)
    setActiveAgentId(AGENT_IDS.POLICY)

    try {
      const result = await callAIAgent(q, AGENT_IDS.POLICY, { session_id: sessionId })
      const parsed = parseAgentResponse<PolicyResponse>(result)
      if (parsed) {
        setMessages(prev => [...prev, { role: 'assistant', content: parsed?.answer ?? parsed?.message ?? 'No answer received.', data: parsed }])
      } else {
        const fallbackText = result?.response?.message || result?.response?.result?.text || 'I was unable to find an answer. Please try rephrasing your question.'
        setMessages(prev => [...prev, { role: 'assistant', content: typeof fallbackText === 'string' ? fallbackText : 'No answer received.' }])
      }
    } catch {
      setError('Failed to get a response. Please try again.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-xl font-semibold tracking-wide">Policy Q&A</h2>
        <p className="text-sm text-muted-foreground mt-1">Ask questions about company policies and review key guidelines</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-4">
          <Card className="border-border/30">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Policy Topics</CardTitle>
              <CardDescription className="text-xs">Click a topic to ask about it</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {policyTopics.map((topic) => (
                <button key={topic} onClick={() => handleAsk(`What is the company policy on ${topic}?`)} className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm text-left hover:bg-secondary/50 transition-colors group">
                  <div className="flex items-center gap-2">
                    <Checkbox checked={!!acknowledged[topic]} onCheckedChange={(checked) => setAcknowledged(prev => ({ ...prev, [topic]: !!checked }))} onClick={(e) => e.stopPropagation()} />
                    <span className={cn(acknowledged[topic] ? 'line-through text-muted-foreground' : '')}>{topic}</span>
                  </div>
                  <FiChevronRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
              ))}
            </CardContent>
          </Card>

          <Card className="border-border/30">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">Knowledge Base</CardTitle>
              <CardDescription className="text-xs">Upload company handbook documents</CardDescription>
            </CardHeader>
            <CardContent>
              <KnowledgeBaseUpload ragId={RAG_ID} />
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card className="border-border/30 flex flex-col h-[560px]">
            <CardHeader className="pb-2 flex-shrink-0">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <FiBookOpen className="h-4 w-4" />
                Policy Chat
              </CardTitle>
            </CardHeader>
            <Separator />
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-4">
                {messages.length === 0 && !loading && (
                  <div className="text-center py-12">
                    <FiBookOpen className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="text-sm text-muted-foreground">Ask a question about company policies or click a topic from the sidebar.</p>
                  </div>
                )}
                {messages.map((msg, idx) => (
                  <div key={idx} className={cn('flex', msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                    <div className={cn('max-w-[85%] rounded-xl px-4 py-3', msg.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-secondary')}>
                      {msg.role === 'assistant' ? (
                        <div className="space-y-3">
                          {msg.data?.policy_topic && (
                            <Badge variant="outline" className="text-xs mb-1">{msg.data.policy_topic}</Badge>
                          )}
                          {renderMarkdown(msg.content)}
                          {Array.isArray(msg.data?.key_points) && msg.data.key_points.length > 0 && (
                            <div className="mt-3 p-2.5 rounded-lg bg-background/50">
                              <p className="text-xs font-semibold mb-1.5 uppercase tracking-wider text-muted-foreground">Key Points</p>
                              <ul className="space-y-1">
                                {msg.data.key_points.map((kp, ki) => (
                                  <li key={ki} className="text-xs flex items-start gap-1.5">
                                    <FiCheck className="h-3 w-3 text-primary mt-0.5 flex-shrink-0" />
                                    {kp}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {Array.isArray(msg.data?.related_topics) && msg.data.related_topics.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2">
                              {msg.data.related_topics.map((rt, ri) => (
                                <button key={ri} onClick={() => handleAsk(`What is the company policy on ${rt}?`)} className="text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors">{rt}</button>
                              ))}
                            </div>
                          )}
                          {msg.data?.source_reference && (
                            <p className="text-[10px] text-muted-foreground mt-2 italic">Source: {msg.data.source_reference}</p>
                          )}
                        </div>
                      ) : (
                        <p className="text-sm">{msg.content}</p>
                      )}
                    </div>
                  </div>
                ))}
                {loading && (
                  <div className="flex justify-start">
                    <div className="bg-secondary rounded-xl px-4 py-3 max-w-[85%]">
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <FiRefreshCw className="h-3.5 w-3.5 animate-spin" />
                        Looking up policy information...
                      </div>
                    </div>
                  </div>
                )}
                {error && (
                  <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm flex items-center gap-2">
                    <FiAlertCircle className="h-4 w-4" />
                    {error}
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>
            </ScrollArea>
            <Separator />
            <div className="p-3 flex gap-2 flex-shrink-0">
              <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about a policy..." onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAsk() } }} disabled={loading} className="flex-1" />
              <Button onClick={() => handleAsk()} disabled={loading || !input.trim()} size="icon">
                <FiSend className="h-4 w-4" />
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}

// ==================== SCREEN 4: MEETINGS ====================

function MeetingsScreen({ sampleData, sessionId, activeAgentId, setActiveAgentId }: {
  sampleData: boolean
  sessionId: string
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
}) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<MeetingResponse | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    teamMemberName: '',
    teamMemberEmail: '',
    teamMemberRole: '',
    preferredDate: '',
    preferredTime: '',
    duration: '30',
  })

  const displayData = sampleData ? SAMPLE_MEETINGS : data
  const meetings = Array.isArray(displayData?.scheduled_meetings) ? displayData.scheduled_meetings : []
  const availableSlots = Array.isArray(displayData?.available_slots) ? displayData.available_slots : []

  const handleSchedule = async () => {
    if (!formData.teamMemberName || !formData.teamMemberEmail) {
      setError('Please provide the team member name and email.')
      return
    }
    setLoading(true)
    setError(null)
    setSuccessMsg(null)
    setActiveAgentId(AGENT_IDS.MEETING)

    try {
      const message = `Schedule a meeting with ${formData.teamMemberName} (${formData.teamMemberRole || 'team member'}) at email ${formData.teamMemberEmail}. Preferred date: ${formData.preferredDate || 'next available'}. Preferred time: ${formData.preferredTime || 'morning'}. Duration: ${formData.duration} minutes.`
      const result = await callAIAgent(message, AGENT_IDS.MEETING, { session_id: sessionId })
      const parsed = parseAgentResponse<MeetingResponse>(result)
      if (parsed) {
        setData(parsed)
        setSuccessMsg('Meeting scheduling request submitted successfully!')
        setFormData({ teamMemberName: '', teamMemberEmail: '', teamMemberRole: '', preferredDate: '', preferredTime: '', duration: '30' })
      } else {
        setError(result?.error || 'Failed to schedule meeting. Please try again.')
      }
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
      setTimeout(() => setSuccessMsg(null), 5000)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-xl font-semibold tracking-wide">Meeting Scheduler</h2>
        <p className="text-sm text-muted-foreground mt-1">Schedule introductory meetings with your team via Google Calendar</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-border/30">
          <CardHeader>
            <CardTitle className="font-serif text-base">Schedule a Meeting</CardTitle>
            <CardDescription className="text-xs">Provide team member details and your preferred time</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="memberName" className="text-xs font-medium">Team Member Name *</Label>
                <Input id="memberName" placeholder="Alex Rivera" value={formData.teamMemberName} onChange={(e) => setFormData(prev => ({ ...prev, teamMemberName: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="memberEmail" className="text-xs font-medium">Email Address *</Label>
                <Input id="memberEmail" type="email" placeholder="alex@company.com" value={formData.teamMemberEmail} onChange={(e) => setFormData(prev => ({ ...prev, teamMemberEmail: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="memberRole" className="text-xs font-medium">Role / Title</Label>
              <Input id="memberRole" placeholder="Engineering Manager" value={formData.teamMemberRole} onChange={(e) => setFormData(prev => ({ ...prev, teamMemberRole: e.target.value }))} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="prefDate" className="text-xs font-medium">Preferred Date</Label>
                <Input id="prefDate" type="date" value={formData.preferredDate} onChange={(e) => setFormData(prev => ({ ...prev, preferredDate: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prefTime" className="text-xs font-medium">Preferred Time</Label>
                <Input id="prefTime" type="time" value={formData.preferredTime} onChange={(e) => setFormData(prev => ({ ...prev, preferredTime: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="duration" className="text-xs font-medium">Duration (min)</Label>
                <Input id="duration" type="number" value={formData.duration} onChange={(e) => setFormData(prev => ({ ...prev, duration: e.target.value }))} min="15" max="120" step="15" />
              </div>
            </div>
            <Button onClick={handleSchedule} disabled={loading || !formData.teamMemberName || !formData.teamMemberEmail} className="w-full">
              {loading ? <><FiRefreshCw className="mr-2 h-4 w-4 animate-spin" />Scheduling...</> : <><FiCalendar className="mr-2 h-4 w-4" />Schedule Meeting</>}
            </Button>

            {error && (
              <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm flex items-center gap-2">
                <FiAlertCircle className="h-4 w-4 flex-shrink-0" />
                {error}
              </div>
            )}
            {successMsg && (
              <div className="p-3 rounded-lg bg-green-50 text-green-800 text-sm flex items-center gap-2">
                <FiCheck className="h-4 w-4" />
                {successMsg}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card className="border-border/30">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <FiCalendar className="h-4 w-4" />
                Scheduled Meetings ({meetings.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {meetings.length > 0 ? (
                <ScrollArea className="h-[320px]">
                  <div className="space-y-3">
                    {meetings.map((meeting, idx) => (
                      <div key={idx} className="p-3 rounded-lg border border-border/20 bg-secondary/30 space-y-2">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-sm font-medium">{meeting?.team_member ?? 'Team Member'}</p>
                            <p className="text-xs text-muted-foreground">{meeting?.role ?? ''}</p>
                          </div>
                          <Badge variant="outline" className={cn('text-xs', getStatusColor(meeting?.status))}>
                            {meeting?.status ?? 'pending'}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1"><FiCalendar className="h-3 w-3" />{meeting?.date ?? 'TBD'}</span>
                          <span className="flex items-center gap-1"><FiClock className="h-3 w-3" />{meeting?.time ?? 'TBD'}</span>
                          <span>{meeting?.duration ?? ''}</span>
                        </div>
                        {meeting?.meeting_link && (
                          <a href={meeting.meeting_link} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline">Join meeting link</a>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <div className="text-center py-8">
                  <FiCalendar className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                  <p className="text-sm text-muted-foreground">No meetings scheduled yet</p>
                </div>
              )}
            </CardContent>
          </Card>

          {availableSlots.length > 0 && (
            <Card className="border-border/30">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium">Available Slots</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {availableSlots.map((slot, idx) => (
                    <Badge key={idx} variant="secondary" className="text-xs">{slot}</Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {displayData?.next_steps && (
            <Card className="border-accent/30 bg-accent/5">
              <CardContent className="p-4 flex items-start gap-3">
                <FiInfo className="h-5 w-5 text-accent flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium mb-0.5">Next Steps</p>
                  <p className="text-sm text-muted-foreground">{displayData.next_steps}</p>
                </div>
              </CardContent>
            </Card>
          )}

          {displayData?.message && (
            <p className="text-sm text-muted-foreground px-1">{displayData.message}</p>
          )}
        </div>
      </div>
    </div>
  )
}

// ==================== SCREEN 5: PROGRESS DASHBOARD ====================

function ProgressScreen({ sampleData, sessionId, activeAgentId, setActiveAgentId }: {
  sampleData: boolean
  sessionId: string
  activeAgentId: string | null
  setActiveAgentId: (id: string | null) => void
}) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<ProgressResponse | null>(null)
  const [queryName, setQueryName] = useState('')
  const [queryDept, setQueryDept] = useState('')
  const [expandedPhase, setExpandedPhase] = useState<number | null>(null)

  const displayData = sampleData ? SAMPLE_PROGRESS : data
  const phases = Array.isArray(displayData?.phases) ? displayData.phases : []
  const alerts = Array.isArray(displayData?.alerts) ? displayData.alerts : []
  const recommendations = Array.isArray(displayData?.recommendations) ? displayData.recommendations : []

  const handleViewProgress = async () => {
    setLoading(true)
    setError(null)
    setActiveAgentId(AGENT_IDS.PROGRESS)
    try {
      const message = `Show the complete onboarding progress for ${queryName || 'the employee'}${queryDept ? ` in the ${queryDept} department` : ''}. Include all phases, completion percentages, individual items, alerts, and recommendations.`
      const result = await callAIAgent(message, AGENT_IDS.PROGRESS, { session_id: sessionId })
      const parsed = parseAgentResponse<ProgressResponse>(result)
      if (parsed) {
        setData(parsed)
      } else {
        setError(result?.error || 'Failed to fetch progress data.')
      }
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
      setActiveAgentId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif text-xl font-semibold tracking-wide">HR Progress Dashboard</h2>
        <p className="text-sm text-muted-foreground mt-1">Track and monitor employee onboarding progress across all phases</p>
      </div>

      <Card className="border-border/30">
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <Label className="text-xs font-medium mb-1 block">Employee Name</Label>
              <Input placeholder="Sarah Johnson" value={queryName} onChange={(e) => setQueryName(e.target.value)} />
            </div>
            <div className="flex-1">
              <Label className="text-xs font-medium mb-1 block">Department</Label>
              <Input placeholder="Engineering" value={queryDept} onChange={(e) => setQueryDept(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button onClick={handleViewProgress} disabled={loading}>
                {loading ? <><FiRefreshCw className="mr-2 h-4 w-4 animate-spin" />Loading...</> : <><FiBarChart2 className="mr-2 h-4 w-4" />View Progress</>}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm flex items-center gap-2">
          <FiAlertCircle className="h-4 w-4 flex-shrink-0" />
          {error}
          <Button variant="ghost" size="sm" onClick={handleViewProgress} className="ml-auto text-destructive">Retry</Button>
        </div>
      )}

      {loading && <LoadingSkeleton lines={6} />}

      {!loading && displayData && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="border-border/30 md:col-span-1">
              <CardContent className="p-5 flex flex-col items-center">
                <CircularProgress value={displayData?.overall_completion ?? 0} size={100} />
                <p className="text-sm font-medium mt-3">Overall Progress</p>
              </CardContent>
            </Card>
            <Card className="border-border/30 md:col-span-3">
              <CardContent className="p-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">Employee</p>
                    <p className="text-sm font-medium mt-1">{displayData?.employee_name ?? queryName || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">Department</p>
                    <p className="text-sm font-medium mt-1">{displayData?.department ?? queryDept || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">Start Date</p>
                    <p className="text-sm font-medium mt-1">{displayData?.start_date ?? 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider">Phases</p>
                    <p className="text-sm font-medium mt-1">{phases.length} total</p>
                  </div>
                </div>
                {displayData?.message && (
                  <div className="mt-4 pt-4 border-t border-border/20">
                    <p className="text-sm text-muted-foreground">{displayData.message}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {phases.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-serif font-semibold text-base">Phase Breakdown</h3>
              {phases.map((phase, idx) => {
                const items = Array.isArray(phase?.items) ? phase.items : []
                const isExpanded = expandedPhase === idx
                return (
                  <Card key={idx} className="border-border/30">
                    <button onClick={() => setExpandedPhase(isExpanded ? null : idx)} className="w-full text-left px-5 py-4 flex items-center justify-between">
                      <div className="flex items-center gap-4 flex-1 min-w-0">
                        <div className="flex-shrink-0">
                          <CircularProgress value={phase?.completion_percentage ?? 0} size={48} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm">{phase?.phase_name ?? `Phase ${idx + 1}`}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <Progress value={phase?.completion_percentage ?? 0} className="h-1.5 flex-1 max-w-[200px]" />
                            <span className="text-xs text-muted-foreground">{phase?.completion_percentage ?? 0}%</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0 ml-4">
                        <Badge variant="secondary" className="text-xs">{items.length} items</Badge>
                        {isExpanded ? <FiChevronUp className="h-4 w-4 text-muted-foreground" /> : <FiChevronDown className="h-4 w-4 text-muted-foreground" />}
                      </div>
                    </button>
                    {isExpanded && items.length > 0 && (
                      <div className="px-5 pb-4">
                        <Separator className="mb-3" />
                        <div className="space-y-2">
                          {items.map((item, iIdx) => (
                            <div key={iIdx} className="flex items-center justify-between py-2 px-3 rounded-lg bg-secondary/30">
                              <div className="flex items-center gap-3">
                                <div className={cn('h-6 w-6 rounded-full flex items-center justify-center text-xs', getStatusColor(item?.status))}>
                                  {getStatusIcon(item?.status)}
                                </div>
                                <div>
                                  <p className="text-sm font-medium">{item?.item_name ?? 'Item'}</p>
                                  {item?.notes && <p className="text-xs text-muted-foreground">{item.notes}</p>}
                                </div>
                              </div>
                              <Badge variant="outline" className={cn('text-xs capitalize', getStatusColor(item?.status))}>
                                {(item?.status ?? 'pending').replace('_', ' ')}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </Card>
                )
              })}
            </div>
          )}

          {(alerts.length > 0 || recommendations.length > 0) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {alerts.length > 0 && (
                <Card className="border-destructive/30 bg-destructive/5">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium flex items-center gap-2 text-destructive">
                      <FiAlertCircle className="h-4 w-4" />
                      Alerts ({alerts.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {alerts.map((alert, idx) => (
                        <li key={idx} className="text-sm flex items-start gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-destructive mt-1.5 flex-shrink-0" />
                          {alert}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
              {recommendations.length > 0 && (
                <Card className="border-accent/30 bg-accent/5">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium flex items-center gap-2 text-accent">
                      <FiTarget className="h-4 w-4" />
                      Recommendations ({recommendations.length})
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {recommendations.map((rec, idx) => (
                        <li key={idx} className="text-sm flex items-start gap-2">
                          <span className="h-1.5 w-1.5 rounded-full bg-accent mt-1.5 flex-shrink-0" />
                          {rec}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </>
      )}

      {!loading && !displayData && !error && (
        <Card className="border-border/30 border-dashed">
          <CardContent className="p-12 text-center">
            <FiBarChart2 className="h-12 w-12 mx-auto text-muted-foreground/40 mb-4" />
            <h3 className="font-serif font-semibold text-lg mb-2">No Progress Data</h3>
            <p className="text-sm text-muted-foreground mb-4 max-w-sm mx-auto">Enter an employee name and click "View Progress" to see their onboarding status.</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}

// ==================== MAIN PAGE ====================

export default function Page() {
  const [activeScreen, setActiveScreen] = useState<Screen>('dashboard')
  const [sampleData, setSampleData] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [employeeName, setEmployeeName] = useState('')
  const [employeeRole, setEmployeeRole] = useState('')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sessionId, setSessionId] = useState('')

  useEffect(() => {
    setSessionId(generateUUID())
  }, [])

  const toggleSidebar = useCallback(() => setSidebarOpen(prev => !prev), [])

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground">
        <SidebarNav activeScreen={activeScreen} onNavigate={setActiveScreen} sidebarOpen={sidebarOpen} onToggleSidebar={toggleSidebar} />

        <div className={cn('transition-all duration-300', sidebarOpen ? 'md:ml-64' : 'md:ml-16')}>
          <header className="sticky top-0 z-20 bg-background/80 backdrop-blur-sm border-b border-border/20">
            <div className="flex items-center justify-between px-4 py-3 max-w-7xl mx-auto">
              <div className="flex items-center gap-3">
                <button onClick={toggleSidebar} className="p-2 rounded-lg hover:bg-secondary transition-colors">
                  {sidebarOpen ? <FiX className="h-5 w-5" /> : <FiMenu className="h-5 w-5" />}
                </button>
                <div className="hidden sm:flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <FiUser className="h-4 w-4 text-muted-foreground" />
                    <Input placeholder="Employee name" value={employeeName} onChange={(e) => setEmployeeName(e.target.value)} className="h-8 w-36 text-sm" />
                  </div>
                  <Input placeholder="Role" value={employeeRole} onChange={(e) => setEmployeeRole(e.target.value)} className="h-8 w-28 text-sm" />
                </div>
              </div>
              <div className="flex items-center gap-3">
                {activeAgentId && (
                  <Badge variant="secondary" className="text-xs flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
                    Agent Active
                  </Badge>
                )}
                <div className="flex items-center gap-2">
                  <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
                  <Switch id="sample-toggle" checked={sampleData} onCheckedChange={setSampleData} />
                </div>
              </div>
            </div>
          </header>

          <main className="max-w-7xl mx-auto px-4 py-6 pb-24">
            <div className="sm:hidden flex items-center gap-2 mb-4">
              <Input placeholder="Employee name" value={employeeName} onChange={(e) => setEmployeeName(e.target.value)} className="h-9 flex-1 text-sm" />
              <Input placeholder="Role" value={employeeRole} onChange={(e) => setEmployeeRole(e.target.value)} className="h-9 w-28 text-sm" />
            </div>

            {activeScreen === 'dashboard' && (
              <DashboardScreen employeeName={employeeName} employeeRole={employeeRole} sampleData={sampleData} sessionId={sessionId} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} />
            )}
            {activeScreen === 'documents' && (
              <DocumentsScreen employeeName={employeeName} sampleData={sampleData} sessionId={sessionId} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} />
            )}
            {activeScreen === 'policy' && (
              <PolicyScreen sampleData={sampleData} sessionId={sessionId} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} />
            )}
            {activeScreen === 'meetings' && (
              <MeetingsScreen sampleData={sampleData} sessionId={sessionId} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} />
            )}
            {activeScreen === 'progress' && (
              <ProgressScreen sampleData={sampleData} sessionId={sessionId} activeAgentId={activeAgentId} setActiveAgentId={setActiveAgentId} />
            )}

            <div className="mt-8">
              <AgentStatusBar activeAgentId={activeAgentId} />
            </div>
          </main>
        </div>
      </div>
    </ErrorBoundary>
  )
}
