// Lucide line icons (same set as the trade tracker app), by short name, so config and data can
// refer to them as plain strings.
import {
  GraduationCap, FilePen, Presentation, BriefcaseBusiness, Users, Landmark, School, Phone, Mail, MapPin,
  Map, MessageCircle, Megaphone, Clock, Hourglass, RefreshCw, Trophy, Info, FileText, Printer, Link,
  TriangleAlert, Eye, ArrowLeft, ArrowRight, ArrowUp, ArrowDown, ExternalLink, Check, FolderOpen, Lock,
  Construction, Upload, Download, Plus, Globe, Settings, LayoutDashboard, Camera, ChevronDown, ChevronRight, ChevronsLeft,
  ChevronsRight, LogOut, Menu, X, Copy, CalendarDays, UserRound, Pencil, Trash2, Search, Columns3,
  EllipsisVertical, EyeOff, Bold, Italic, Underline, Strikethrough, Heading2, Heading3, List, ListOrdered, TextQuote,
  Undo2, Redo2, Unlink, ImageIcon, ChartColumn,
} from 'lucide-react'

const ICONS = {
  admission: GraduationCap, exam: FilePen, students: GraduationCap, teachers: Presentation,
  staff: BriefcaseBusiness, people: Users, established: Landmark, school: School, phone: Phone, email: Mail,
  location: MapPin, map: Map, help: MessageCircle, notices: Megaphone, clock: Clock, waiting: Hourglass,
  refresh: RefreshCw, trophy: Trophy, info: Info, file: FileText, print: Printer, link: Link,
  warning: TriangleAlert, eye: Eye, back: ArrowLeft, next: ArrowRight, up: ArrowUp, down: ArrowDown,
  external: ExternalLink, check: Check, folder: FolderOpen, lock: Lock, construction: Construction,
  upload: Upload, download: Download, plus: Plus, globe: Globe, settings: Settings, dashboard: LayoutDashboard, chart: ChartColumn,
  camera: Camera, caret: ChevronDown, chevron: ChevronRight, collapse: ChevronsLeft, expand: ChevronsRight, signout: LogOut,
  menu: Menu, close: X, copy: Copy, calendar: CalendarDays, user: UserRound,
  edit: Pencil, trash: Trash2, search: Search, columns: Columns3,
  more: EllipsisVertical, hide: EyeOff,
  bold: Bold, italic: Italic, underline: Underline, strike: Strikethrough, h2: Heading2, h3: Heading3, bullets: List,
  numbers: ListOrdered, quote: TextQuote, undo: Undo2, redo: Redo2, unlink: Unlink, image: ImageIcon,
}

export default function Icon({ name, className = '', ...rest }) {
  const Svg = ICONS[name]
  if (!Svg) return null
  return <Svg size="1em" strokeWidth={2} className={`ic ${className}`.trim()} aria-hidden="true" {...rest} />
}
