import { afterEach, describe, expect, it } from 'vitest';
import { makeApp, signIn } from '../../helpers.js';

describe('lists', () => {
  let close: () => Promise<void> = async () => undefined;
  afterEach(() => close());

  async function setup() {
    const made = await makeApp();
    close = () => made.app.close();
    return signIn(made.app);
  }

  it('reads a CSV with named columns and hides passwords in the preview', async () => {
    const me = await setup();
    const csv =
      'Number,Username,Password\r\n27820000001,1001,"pass,word-1001"\r\n27820000002,1002,pw\r\n';
    const res = await me.send('PUT', 'lists', { name: 'Extensions', csv });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      columns: ['number', 'username', 'password'],
      row_count: 2,
      preview: [
        ['27820000001', '1001', '••••1001'],
        ['27820000002', '1002', '••••'],
      ],
    });
    expect(JSON.stringify(res.body)).not.toContain('pass,word');
  });

  it('takes a plain column of numbers as the number column', async () => {
    const me = await setup();
    const res = await me.send('PUT', 'lists', {
      name: 'Numbers',
      csv: '27820000001\n27820000002\n',
    });
    expect(res.body.data).toMatchObject({ columns: ['number'], row_count: 2 });
  });

  it('says which line is wrong', async () => {
    const me = await setup();
    const short = await me.send('PUT', 'lists', { name: 'Bad', csv: 'number,caller\n1,2\n3\n' });
    expect(short.body.data.csv.format.message).toBe('Line 3 has 1 values; the first line names 2');
    const semi = await me.send('PUT', 'lists', { name: 'Bad', csv: 'number\n"1;2"\n' });
    expect(semi.body.data.csv.format.message).toContain('without ; [ or ]');
  });

  it('replaces, renames and deletes a list', async () => {
    const me = await setup();
    const id = (await me.send('PUT', 'lists', { name: 'A', csv: 'number\n1\n' })).body.data.id;
    const replaced = await me.send('POST', `lists/${id}`, { name: 'A', csv: 'number\n1\n2\n' });
    expect(replaced.body.data.row_count).toBe(2);
    const renamed = await me.send('PATCH', `lists/${id}`, { name: 'B' });
    expect(renamed.body.data.name).toBe('B');
    expect((await me.send('DELETE', `lists/${id}`)).status).toBe(200);
    expect((await me.send('GET', `lists/${id}`)).status).toBe(404);
  });
});
