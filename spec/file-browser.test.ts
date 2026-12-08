// ファイルAPI (File.create / File.get / File.remove) のブラウザ版テスト。
// 実サーバー（spec/config.ts の AppPot）に対して検証する。
// Node では実行できないため（Blob による送信はブラウザ前提）、window が無い環境ではスキップする。
import {
  AppPot,
  account
} from './config';

const isBrowser = typeof window !== 'undefined';

(isBrowser ? describe : xdescribe)('ファイルAPI（ブラウザ版・実サーバー）のテスト', function(){
  const TEXT = 'apppot-sdk-js file test (browser)';
  const fileName = 'sdk-browser-test-' + Date.now() + '.txt';

  beforeAll(function(done){
    AppPot.LocalAuthenticator.login(account.username, account.password)
    .then(function(){ done(); }, function(e){ done.fail(e); });
  });

  it('File.createでアップロードし、File.getで同じ内容を取得して、File.removeで削除できる', function(done){
    const content = new Blob([TEXT], {type: 'text/plain'});
    let created;

    AppPot.File.create(fileName, content)
    .then(function(file){
      created = file;
      // サーバー側でファイル名は採番されるため、以降は作成時に返された name を使う
      expect(typeof file.name).toBe('string');
      expect(file.name.length).toBeGreaterThan(0);
      return AppPot.File.get(file.name);
    })
    .then(function(data){
      expect(String(data)).toBe(TEXT);
      return created.remove(created.name);
    })
    .then(function(){ done(); }, function(e){ done.fail(e); });
  }, 30000); // 実サーバーへの作成・取得・削除の 3 往復分を見込む
});
