interface Props { children: React.ReactNode; testid: string }

export const Modal = ({ children, testid }: Props) => (
  <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/80 p-4 backdrop-blur-md sm:items-center">
    <div data-testid={testid} className="anim-fade-up w-full max-w-sm rounded-3xl border border-line bg-surface p-6 text-center shadow-[0_30px_80px_rgba(0,0,0,.6)]">
      {children}
    </div>
  </div>
);

export const ModalButton = ({ testid, onClick, children, primary }: { testid: string; onClick: () => void; children: React.ReactNode; primary?: boolean }) => (
  <button
    type="button"
    data-testid={testid}
    onClick={onClick}
    className={`mt-2 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-bold transition-[background-color,transform] duration-150 active:scale-[.98]
      ${primary ? 'bg-lime text-ink hover:bg-lime/90' : 'border border-line bg-raised text-slate-100 hover:bg-line'}`}
  >
    {children}
  </button>
);
