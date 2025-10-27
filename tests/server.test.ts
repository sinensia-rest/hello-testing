import request from 'supertest';

let app: any;
let sequelize: any;
let Customer: any;
let ready: Promise<any>;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  const mod = await import('../src/server');
  app = mod.app;
  sequelize = mod.sequelize;
  Customer = mod.Customer;
  ready = mod.ready;
  await ready;
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

afterAll(async () => {
  // Ensure we close sequelize if it was instantiated
  await sequelize.close();
});

describe('Server endpoints (with mocked DB)', () => {
  test('GET / returns headers JSON as text/html', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    const parsed = JSON.parse(res.text);
    expect(parsed).toHaveProperty('host');
  });

  test('GET /customer returns mocked empty array', async () => {
    jest.spyOn(Customer, 'findAll').mockResolvedValue([]);

    const res = await request(app).get('/customer');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual([]);
  });

  test('POST /customer creates a customer and returns 201 with body (mocked)', async () => {
    const alice = { id: 1, name: 'Alice' };
    jest.spyOn(Customer, 'create').mockResolvedValue(alice as any);

    const res = await request(app)
      .post('/customer')
      .send({ name: 'Alice' })
      .set('Content-Type', 'application/json');

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: 'Alice' });
    expect(res.body).toHaveProperty('id', 1);
  });

  test('GET /customer/:id retrieves created customer (mocked)', async () => {
    const bob = { id: 2, name: 'Bob' };
    jest.spyOn(Customer, 'create').mockResolvedValue(bob as any);
    jest.spyOn(Customer, 'findByPk').mockResolvedValue(bob as any);

    const create = await request(app)
      .post('/customer')
      .send({ name: 'Bob' })
      .set('Content-Type', 'application/json');
    const id = create.body.id;

    const res = await request(app).get(`/customer/${id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id, name: 'Bob' });
  });

  test('GET /customer/:id returns 404 for missing (mocked)', async () => {
    jest.spyOn(Customer, 'findByPk').mockResolvedValue(null);

    const res = await request(app).get('/customer/9999');
    expect(res.status).toBe(404);
  });

  test('PUT /customer/:id updates existing and returns success (mocked)', async () => {
    const id = 3;
    jest.spyOn(Customer, 'update').mockResolvedValue([1]);
    jest.spyOn(Customer, 'findByPk').mockResolvedValue({ id, name: 'Carolyn' } as any);

    const res = await request(app)
      .put(`/customer/${id}`)
      .send({ name: 'Carolyn' })
      .set('Content-Type', 'application/json');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true });

    const get = await request(app).get(`/customer/${id}`);
    expect(get.body).toMatchObject({ id, name: 'Carolyn' });
  });

  test('PUT /customer/:id returns 404 with error JSON for missing (mocked)', async () => {
    jest.spyOn(Customer, 'update').mockResolvedValue([0]);

    const res = await request(app)
      .put('/customer/12345')
      .send({ name: 'Nobody' })
      .set('Content-Type', 'application/json');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, code: 404, error: 'Not found' });
  });

  test('DELETE /customer/:id removes and returns 204; follow-up GET is 404 (mocked)', async () => {
    const id = 4;
    jest.spyOn(Customer, 'create').mockResolvedValue({ id, name: 'Dave' } as any);
    jest.spyOn(Customer, 'destroy').mockResolvedValue(1);
    // After deletion, any lookup should return null
    jest.spyOn(Customer, 'findByPk').mockResolvedValue(null as any);

    const create = await request(app)
      .post('/customer')
      .send({ name: 'Dave' })
      .set('Content-Type', 'application/json');

    const del = await request(app).delete(`/customer/${id}`);
    expect(del.status).toBe(204);
    expect(del.text).toBe('');

    const get = await request(app).get(`/customer/${id}`);
    expect(get.status).toBe(404);
  });
});
