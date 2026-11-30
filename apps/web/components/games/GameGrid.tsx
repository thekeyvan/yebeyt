import { FRIEND_GAMES } from "../../lib/games/copy";
import { GAMES, webApp } from "../../lib/home/games";
import { GameIcon } from "../site/GameIcon";
import { GlobeIcon } from "../site/icons";

/** All nine games as whole-card links to their pages in the web app; the two with a friend say they need an account. */
export function GameGrid() {
  return (
    <ul className="s-gamegrid">
      {GAMES.map(({ key, name, line, path }) => (
        <li key={key}>
          <a className="s-card s-gcard" href={webApp(path)}>
            <GameIcon game={key} />
            <span className="s-game-text">
              <h3>{name}</h3>
              <span>{line}</span>
              <span className="s-game-play">
                <GlobeIcon />
                {FRIEND_GAMES.includes(key) ? "روی وب، با حساب" : "روی وب بازی کن"}
              </span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
