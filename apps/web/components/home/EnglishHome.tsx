import { WEBAPP_URL } from "../../lib/config";
import { Frame } from "../site/Frame";
import { WebButton } from "../site/WebButton";

/** The English home page: what it is, and the way into the web app. */
export function EnglishHome() {
  return (
    <Frame lang="en">
      <section id="download" className="s-en-home s-wrap">
        <h1>Every couplet, a game.</h1>
        <p className="s-lead">A new couplet every day, games with poetry, and mosha&apos;ere (poetry duels) with your friends.</p>
        <WebButton href={WEBAPP_URL}>Play on the web</WebButton>
        <p className="s-soon">Free · no account needed · iPhone and Android apps: coming soon</p>
      </section>
    </Frame>
  );
}
