import { createTestEnv, pressRole, screen, signInAs, waitFor, type TestEnv } from '../helpers/testApp';

/** C2 · Comparación histórica — actions 1–3 + contents + back-end calls. */
describe('C2 · Comparación histórica', () => {
  let env: TestEnv;
  beforeEach(async () => {
    env = createTestEnv();
    await signInAs('coordinator');
    await pressRole('Comparar →');
    await screen.findByTestId('paired-chart');
  });

  it('shows period chips, current vs. reference, paired bar chart, indicator table and insight', async () => {
    expect(screen.getByRole('radio', { name: 'Mensual' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Trimestral' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Personalizado' })).toBeTruthy();
    expect(screen.getByTestId('current-label').props.children).toBe('Oct 2026');
    expect(screen.getByText('Sep 2026')).toBeTruthy();
    expect(screen.getByTestId('indicator-table')).toBeTruthy();
    expect(screen.getByText('+20 %')).toBeTruthy();
    expect(screen.getByText('Hallazgo')).toBeTruthy();
    expect(env.server.requestLog.find((r) => r.path === '/stats/compare')?.query?.period).toBe('mensual');
  });

  it('1 · Change period → charts recalculated', async () => {
    await pressRole('Trimestral', 'radio');
    await waitFor(() => expect(screen.getByTestId('current-label').props.children).toBe('Ago–Oct 2026'));
    expect(screen.getByText('May–Jul 2026')).toBeTruthy();
    expect(env.server.requestLog.some((r) => r.path === '/stats/compare' && r.query?.period === 'trimestral')).toBe(true);
  });

  it('2 · Insufficient data → data-confidence alert', async () => {
    expect(screen.queryByTestId('data-confidence-alert')).toBeNull();
    await pressRole('Personalizado', 'radio');
    expect(await screen.findByTestId('data-confidence-alert')).toBeTruthy();
  });

  it('3 · Back (←) → C1 Resumen operativo', async () => {
    await pressRole('Volver');
    await waitFor(() => expect(screen).toHavePathname('/coordinador'));
  });
});
