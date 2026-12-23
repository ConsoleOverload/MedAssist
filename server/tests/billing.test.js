import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { useTestServer } from './helpers.js';
import { Invoice } from '../src/models/Invoice.js';
import { Patient } from '../src/models/Patient.js';

describe('Billing and registration', () => {
  const api = useTestServer();
  const createInvoice = async (body) =>
    api.request('POST', '/billing', {
      as: 'receptionist',
      body: { patientId: (await Patient.findOne())._id, ...body },
    });

  test('totals are calculated by the server, to the cent', async () => {
    const { status, body } = await createInvoice({
      items: [
        { description: 'Consultation', quantity: 3, unitPrice: 19.99, amount: 1 },
        { description: 'Dressing', unitPrice: 0.1 },
      ],
      discount: 5,
      tax: 2.5,
    });
    assert.equal(status, 201);
    const { subtotal, totalAmount, balanceAmount, items } = body.data;
    assert.deepEqual([items[0].amount, subtotal, totalAmount, balanceAmount], [59.97, 60.07, 57.57, 57.57]);
  });

  test('a discount cannot exceed the subtotal', async () => {
    const { status } = await createInvoice({ items: [{ description: 'X', unitPrice: 10 }], discount: 11 });
    assert.equal(status, 422);
  });

  test('part payments add up, and overpayment is refused', async () => {
    const { body } = await createInvoice({ items: [{ description: 'X', unitPrice: 100 }] });
    const pay = (amount) =>
      api.request('POST', `/billing/${body.data._id}/payments`, { as: 'receptionist', body: { amount } });

    const first = await pay(33.33);
    assert.equal(first.body.data.status, 'partially_paid');
    assert.equal((await pay(66.68)).status, 422);
    const last = await pay(66.67);
    assert.deepEqual([last.body.data.status, last.body.data.balanceAmount], ['paid', 0]);
    assert.equal((await pay(1)).status, 409);
  });

  test('the same payment submitted five times at once is recorded once', async () => {
    const { body } = await createInvoice({ items: [{ description: 'X', unitPrice: 50 }] });
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        api.request('POST', `/billing/${body.data._id}/payments`, { as: 'receptionist', body: { amount: 50 } })
      )
    );
    assert.equal(results.filter((r) => r.status === 200).length, 1);
    const invoice = await Invoice.findById(body.data._id);
    assert.deepEqual([invoice.paidAmount, invoice.payments.length], [50, 1]);
  });

  test('patients see only their own invoices', async () => {
    const { body } = await api.request('GET', '/billing', { as: 'otherPatient' });
    assert.ok(body.data.length > 0);
    assert.ok(body.data.every((invoice) => invoice.patientId.mrn === 'MRN-10022'));
    const foreign = await Invoice.findOne({ invoiceNumber: 'INV-20260930-001' });
    assert.equal((await api.request('GET', `/billing/${foreign._id}`, { as: 'otherPatient' })).status, 404);
  });

  test('patients registered at the same moment get different MRNs', async () => {
    const register = (n) =>
      api.request('POST', '/patients', {
        as: 'receptionist',
        body: {
          firstName: 'Test',
          lastName: `Person ${n}`,
          dateOfBirth: '1980-01-01',
          gender: 'other',
          phone: `555-020-000${n}`,
          email: '',
          bloodGroup: 'Unknown',
        },
      });
    await api.tokenFor('receptionist');
    const results = await Promise.all([1, 2, 3, 4, 5].map(register));
    assert.ok(results.every((r) => r.status === 201));
    assert.equal(new Set(results.map((r) => r.body.data.mrn)).size, 5);
    assert.ok(results.every((r) => Number(r.body.data.mrn.slice(4)) > 10024)); // continues the series
    assert.equal((await register(1)).status, 409);
  });

  test('lists are paginated and limits are capped', async () => {
    const { body } = await api.request('GET', '/patients?limit=2&page=2', { as: 'receptionist' });
    assert.equal(body.data.length, 2);
    assert.equal(body.meta.page, 2);
    assert.ok(body.meta.pages >= 2);
    const big = await api.request('GET', '/patients?limit=99999', { as: 'receptionist' });
    assert.equal(big.body.meta.limit, 100);
  });

  test('search matches first and last name together', async () => {
    const { body } = await api.request('GET', '/patients?search=arthur%20pend', { as: 'receptionist' });
    assert.deepEqual(body.data.map((p) => p.mrn), ['MRN-10021']);
  });

  test('admin KPIs come from the database, and admins can open both desks', async () => {
    const { body } = await api.request('GET', '/dashboard/stats', { as: 'admin' });
    const { arrivedQueue, inConsultation, completedToday, totalRevenue } = body.data.kpis;
    assert.deepEqual([arrivedQueue, inConsultation, completedToday], [1, 1, 0]);
    assert.ok(totalRevenue >= 180);
    const doctorView = await api.request('GET', '/dashboard/stats?view=doctor', { as: 'admin' });
    assert.equal(doctorView.body.data.todayAppointments.length, 4);
    const deskView = await api.request('GET', '/dashboard/stats?view=receptionist', { as: 'admin' });
    assert.equal(deskView.body.data.waitingQueue.length, 2);
  });
});
