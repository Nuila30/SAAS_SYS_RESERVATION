import type { CalendarView } from '@/shared/lib/dates';

interface BranchOption { publicId: string; name: string }

interface CalendarToolbarProps {
  date: string;
  view: CalendarView;
  search: string;
  branchPublicId: string;
  branches: BranchOption[];
  canExport: boolean;
  canSendWhatsapp: boolean;
  onDateChange: (value: string) => void;
  onViewChange: (value: CalendarView) => void;
  onSearchChange: (value: string) => void;
  onBranchChange: (value: string) => void;
  onPrevious: () => void;
  onNext: () => void;
  onToday: () => void;
  onPrint: () => void;
  onWhatsapp: () => void;
}

export function CalendarToolbar(props: CalendarToolbarProps) {
  return (
    <section className="calendar-toolbar no-print">
      <div className="calendar-toolbar__date">
        <button type="button" onClick={props.onToday}>Hoy</button>
        <button type="button" onClick={props.onPrevious} aria-label="Periodo anterior">←</button>
        <input type="date" value={props.date} onChange={(event) => props.onDateChange(event.target.value)} />
        <button type="button" onClick={props.onNext} aria-label="Periodo siguiente">→</button>
      </div>

      <div className="segmented" aria-label="Vista del calendario">
        {(['day', 'week', 'month'] as const).map((view) => (
          <button
            type="button"
            key={view}
            className={props.view === view ? 'is-active' : ''}
            onClick={() => props.onViewChange(view)}
          >
            {view === 'day' ? 'Día' : view === 'week' ? 'Semana' : 'Mes'}
          </button>
        ))}
      </div>

      <div className="calendar-toolbar__filters">
        {props.branches.length > 1 && (
          <select value={props.branchPublicId} onChange={(event) => props.onBranchChange(event.target.value)}>
            <option value="">Todas las sucursales</option>
            {props.branches.map((branch) => <option key={branch.publicId} value={branch.publicId}>{branch.name}</option>)}
          </select>
        )}
        <label className="search-field">
          <span aria-hidden="true">⌕</span>
          <input
            type="search"
            value={props.search}
            onChange={(event) => props.onSearchChange(event.target.value)}
            placeholder="Huésped, habitación, teléfono…"
          />
        </label>
      </div>

      <div className="calendar-toolbar__actions">
        {props.canExport && <button type="button" onClick={props.onPrint}>Reporte</button>}
        <button type="button" className="button-whatsapp" onClick={props.onWhatsapp} disabled={!props.canSendWhatsapp}>
          WhatsApp
        </button>
      </div>
    </section>
  );
}
