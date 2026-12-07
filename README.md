# AHC Extended Standings

AHCごとの上位スコア・ユーザー・成績日時を表示する非公式サイトです。

## セットアップ

1. GitHub Settings → Secrets and variables → Actions → New repository secret に `ATCODER_SESSION` を追加します。値は自分のAtCoderログイン済みブラウザの `REVEL_SESSION` Cookieです。値をコミット・共有しないでください。
2. Actions → Update standings → Run workflow で取得を開始します。定期更新は毎日09:15 JSTです（遅延する場合があります）。
3. 公開する場合のみ、GitHub Pagesを利用可能なリポジトリにし、Settings → Pages → Source を GitHub Actions に設定します。Actions の Variables に `ENABLE_PAGES=true` を設定し、Actions → Deploy pages → Run workflow を実行します。公開設定は自分で確認してください。

## GitHub Actions の使い分け

- **Update standings**: 毎日09:15 JSTまたは手動でAtCoderからデータを取得し、JSONをコミットします。成功後に Deploy pages を呼び出します。取得コードの変更をpushした場合はテストのみ実行します。
- **Deploy pages**: 保存済みの `site/` を公開します。HTML・JavaScriptなど `site/**` の変更をmainへpushすると自動実行されます。手動でも実行でき、AtCoderへの通信やPythonのセットアップは行いません。
- 公開は `ENABLE_PAGES=true` の場合のみ実行します。Actionsが `GITHUB_TOKEN` で行うデータコミットではpushトリガーが起動しないため、Update standingsから再利用可能ワークフローを直接呼び出します。

## ローカル実行

```powershell
python -m pip install -r requirements.txt
python -m unittest discover -s tests
python update.py
python -m http.server 8000 --bind 127.0.0.1 --directory site
```

`update.py` は環境変数 `ATCODER_SESSION` がなければ非表示入力でCookieを求めます。ブラウザで http://127.0.0.1:8000/ を開きます。

## 仕様

- AtCoder Problems のコンテスト一覧から終了済みの `ahc` + 数字のIDを選択。
- AtCoderの延長戦順位表を取得。HTTP 404/410 の場合のみ本番順位表にフォールバック。認証失敗等はエラーとし既存データを破棄しない。
- 同じユーザーが複数行に現れる場合は公式順位表の最上位行を採用。公式順位を維持するため順位が飛ぶことがあります。上位100ユーザーを保存します。
- スコアはJSON値を100で割った値。日時は開始時刻 + `Elapsed`（ナノ秒）からの推定で、実際の提出時刻と一致するかは未検証です。
- `site/data/standings.json` のみ公開用に生成。Cookieや元の認証済みJSONは保存しません。
- 取得は逐次実行、各リクエスト間に2秒以上の待機。429等が返った場合は中断します。AtCoderの利用規約・データ公開条件を確認してから運用してください。

AtCoderおよびAtCoder Problemsの非公式利用です。API仕様・利用条件の変更により動作しなくなる可能性があります。
