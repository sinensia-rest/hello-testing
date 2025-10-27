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

afterAll(async () => {
  await sequelize.close();
});

beforeEach(async () => {
  // Reset tables between tests to keep isolation
  await Customer.destroy({ where: {}, truncate: true });
});

describe('Server endpoints', () => {
  test('GET / returns headers JSON as text/html', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/html/);
    // body should be a JSON string of headers
    const parsed = JSON.parse(res.text);
    expect(parsed).toHaveProperty('host');
  });

  test('GET /customer initially returns empty array', async () => {
    const res = await request(app).get('/customer');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual([]);
  });

  test('POST /customer creates a customer and returns 201 with body', async () => {
    const res = await request(app)
      .post('/customer')
      .send({ name: 'Alice' })
      .set('Content-Type', 'application/json');
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ name: 'Alice' });
    expect(res.body).toHaveProperty('id');
  });

  test('GET /customer/:id retrieves created customer', async () => {
    const create = await request(app)
      .post('/customer')
      .send({ name: 'Bob' })
      .set('Content-Type', 'application/json');
    const id = create.body.id;

    const res = await request(app).get(`/customer/${id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id, name: 'Bob' });
  });

  test('GET /customer/:id returns 404 for missing', async () => {
    const res = await request(app).get('/customer/9999');
    expect(res.status).toBe(404);
  });

  test('PUT /customer/:id updates existing and returns success', async () => {
    const create = await request(app)
      .post('/customer')
      .send({ name: 'Carol' })
      .set('Content-Type', 'application/json');
    const id = create.body.id;

    const res = await request(app)
      .put(`/customer/${id}`)
      .send({ name: 'Carolyn' })
      .set('Content-Type', 'application/json');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true });

    // verify persisted
    const get = await request(app).get(`/customer/${id}`);
    expect(get.body).toMatchObject({ id, name: 'Carolyn' });
  });

  test('PUT /customer/:id returns 404 with error JSON for missing', async () => {
    const res = await request(app)
      .put('/customer/12345')
      .send({ name: 'Nobody' })
      .set('Content-Type', 'application/json');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, code: 404, error: 'Not found' });
  });

  test('DELETE /customer/:id removes and returns 204; follow-up GET is 404', async () => {
    const create = await request(app)
      .post('/customer')
      .send({ name: 'Dave' })
      .set('Content-Type', 'application/json');
    const id = create.body.id;

    const del = await request(app).delete(`/customer/${id}`);
    expect(del.status).toBe(204);
    expect(del.text).toBe('');

    const get = await request(app).get(`/customer/${id}`);
    expect(get.status).toBe(404);
  });
});
