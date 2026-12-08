// ファイルAPI (File.create / File.update / File.get) のテスト。
// 実サーバーには接続せず、ローカルのモックサーバーに対して検証する。
const http = require('http');
const NodeBuffer = require('buffer').Buffer;
const AppPotSDK = require('../');

const API_PATH = '/api/4/jp.co.ncdc.sdk/1.0.0/';
const FILE_NAME = 'sample.bin';
// 0x0d 0x0a (CRLF) や 0x80 以上を含むバイナリで、文字列変換されると壊れるもの
const BINARY = NodeBuffer.from([0x00, 0x0d, 0x0a, 0x7f, 0x80, 0xff, 0x01]);

interface ReceivedRequest {
  method: string;
  path: string;
  contentType: string;
  body: Buffer;
}

let server;
let baseUrl: string;
let AppPot;
let lastRequest: ReceivedRequest | undefined;

beforeAll(function(done){
  server = http.createServer(function(req, res){
    const chunks = [];
    req.on('data', function(c){ chunks.push(c); });
    req.on('end', function(){
      const path = req.url.split('?')[0];
      if(req.method === 'GET' && path === API_PATH + 'files/' + FILE_NAME){
        res.setHeader('Content-Type', 'application/octet-stream');
        res.end(BINARY);
        return;
      }
      lastRequest = {
        method: req.method,
        path: path,
        contentType: req.headers['content-type'] || '',
        body: Buffer.concat(chunks)
      };
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({
        status: 'ok',
        results: {name: FILE_NAME, url: baseUrl + API_PATH + 'files/' + FILE_NAME}
      }));
    });
  });
  server.listen(0, '127.0.0.1', function(){
    baseUrl = 'http://127.0.0.1:' + server.address().port + '/';
    AppPot = AppPotSDK.getService({
      url: baseUrl,
      appId: 'jp.co.ncdc.sdk',
      appKey: 'dummy',
      appVersion: '1.0.0',
      companyId: 4,
    });
    done();
  });
});

afterAll(function(done){
  server.close(done);
});

describe('ファイルAPIのテスト', function(){
  it('File.createでファイルをmultipartで送信できる', async function(){
    const file = await AppPot.File.create(FILE_NAME, BINARY);

    expect(lastRequest.method).toBe('POST');
    expect(lastRequest.path).toBe(API_PATH + 'files');
    expect(lastRequest.contentType).toMatch(/^multipart\/form-data; boundary=/);
    expect(lastRequest.body.indexOf(NodeBuffer.from('name="entity"'))).toBeGreaterThan(-1);
    expect(lastRequest.body.indexOf(NodeBuffer.from('{"name":"' + FILE_NAME + '"}'))).toBeGreaterThan(-1);
    expect(lastRequest.body.indexOf(NodeBuffer.from('name="file"'))).toBeGreaterThan(-1);
    // バイナリ内容がそのままボディに含まれること
    expect(lastRequest.body.indexOf(BINARY)).toBeGreaterThan(-1);
    expect(file.name).toBe(FILE_NAME);
  });

  it('File.updateでファイルをmultipartで更新できる', async function(){
    const file = new AppPot.File(FILE_NAME, baseUrl + API_PATH + 'files/' + FILE_NAME);
    await file.update(FILE_NAME, BINARY);

    expect(lastRequest.method).toBe('PUT');
    expect(lastRequest.path).toBe(API_PATH + 'files/' + FILE_NAME);
    expect(lastRequest.contentType).toMatch(/^multipart\/form-data; boundary=/);
    expect(lastRequest.body.indexOf(BINARY)).toBeGreaterThan(-1);
  });

  it('File.getでバイナリをそのまま取得できる', async function(){
    const data = await AppPot.File.get(FILE_NAME);

    expect(Buffer.isBuffer(data)).toBe(true);
    expect(data.equals(BINARY)).toBe(true);
  });
});
