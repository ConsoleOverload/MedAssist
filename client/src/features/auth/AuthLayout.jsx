import { Icon } from '../../components/ui/index.js';

export const AuthLayout = ({ title, description, children, footer }) => (
  <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
    <div className="mb-6 flex items-center gap-3 text-primary">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-on-primary">
        <Icon name="local_hospital" className="!text-[24px]" />
      </span>
      <span className="text-xl font-bold">MedAssist</span>
    </div>
    <div className="w-full max-w-md rounded-xl border border-surface-container-high bg-surface-container-lowest p-6 shadow-raised sm:p-8">
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="mb-6 mt-1 text-sm text-on-surface-variant">{description}</p>
      {children}
    </div>
    <p className="mt-5 text-sm text-on-surface-variant">{footer}</p>
  </main>
);
