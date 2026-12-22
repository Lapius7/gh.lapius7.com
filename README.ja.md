# gh.lapius7.com

[English](README.md)

[gh.lapius7.com](https://gh.lapius7.com) のソースコードです。GitHub の活動を表示する小さなダッシュボードです。

依存パッケージのない Node.js サーバーが静的ページと、GitHub GraphQL API をもとにしたキャッシュ付きの JSON API を配信します。このリポジトリは参考用に公開しており、自分でホスティングすることは想定していません。

[/contribution](https://gh.lapius7.com/contribution) には、他の人や組織の公開リポジトリのうち、既定ブランチに自分のコミットがあるものを一覧表示します。

自分が関わったリポジトリはサイト内で開けます。所属する組織のものは `/org/{org}/repos/{repo}`（組織のページは `/org/{org}`）、それ以外は `/other-repos/{owner}/{repo}` で、どう関わったかも表示します。ホーム画面に追加して、アプリのように使うこともできます。

プロフィールページには、[bin.lapius7.com](https://bin.lapius7.com) で公開しているコードを一覧する SourceBin タブもあります。
