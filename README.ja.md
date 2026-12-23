# gh.lapius7.com

[English](README.md)

[gh.lapius7.com](https://gh.lapius7.com) のソースコードです。GitHub の活動を表示する小さなダッシュボードです。

依存パッケージのない Node.js サーバーが静的ページと、GitHub GraphQL API をもとにしたキャッシュ付きの JSON API を配信します。このリポジトリは参考用に公開しており、自分でホスティングすることは想定していません。

[/contribution](https://gh.lapius7.com/contribution) には、他の人や組織の公開リポジトリのうち、自分が作者か共同作者で、そのリポジトリで生まれたコミットがデフォルトブランチにあるものを一覧表示します。Pull Request や Issue を出しただけのリポジトリと、別のリポジトリから履歴を取り込んだだけのリポジトリは含めません。

[/push/pulls](https://gh.lapius7.com/push/pulls) と [/push/issues](https://gh.lapius7.com/push/issues) には、公開リポジトリに自分が出した Pull Request と Issue を新しい順に並べます。一覧は、自分のリポジトリ（ohatwikeeper 組織を含む）か、他の人のリポジトリかで絞り込むことができます。`/contribution` を含む3ページは、タブで切り替えます。

自分が関わったリポジトリはサイト内で開けます。所属する組織のものは `/org/{org}/repos/{repo}`（組織のページは `/org/{org}`）、それ以外は `/other-repos/{owner}/{repo}` で、どう関わったかも表示します。ホーム画面に追加して、アプリのように使うこともできます。

プロフィールページには、[bin.lapius7.com](https://bin.lapius7.com) で公開しているコードを一覧する SourceBin タブもあります。
