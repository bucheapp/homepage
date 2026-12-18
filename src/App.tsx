
import "./App.css";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import GameCanvas from "./game/Game";

const skills = [
  {
    category: "Languages",
    items: ["Java", "Python", "JavaScript", "TypeScript", "Rust", "Kotlin"],
  },
  {
    category: "Framework",
    items: ["Spring Boot", "React"],
  },
];

const HomePage = () => {
  return (
    <main>
      <div className="floating-background">
        <span className="floating-text float-one">bucheapp</span>
        <span className="floating-text float-two">bucheapp</span>
        <span className="floating-text float-three">bucheapp</span>
      </div>

      <nav className="navbar">
        <a href="#" className="logo">bucheapp</a>

        <div className="nav-links">
          <a href="#about">About</a>
          <a href="#stack">Skills</a>
          <a href="#game">Game</a>
          <a href="#contact">Contact</a>
        </div>

        <a
          href="https://github.com/bucheapp"
          target="_blank"
          rel="noopener noreferrer"
          className="nav-contact"
        >
          GitHub ↗
        </a>
      </nav>

      <section id="about" className="section about">
        <div className="about-content">
          <h1 className="section-heading">
            About <span>me.</span>
          </h1>

          <div className="about-description">
            <p>
              主にバックエンドのシステム、
              デスクトップアプリを開発しています。
            </p>

            <div className="location">
              <span>LOCATION</span>
              <strong>Japan</strong>
            </div>
          </div>
        </div>
      </section>

      <section id="stack" className="section stack">
        <h2 className="section-title">
          Skills<span>.</span>
        </h2>

        <div className="skills-list">
          {skills.map((group) => (
            <div className="skill-row" key={group.category}>
              <h3>{group.category}</h3>

              <div className="skill-items">
                {group.items.map((item) => (
                  <span className="skill-tag" key={item}>
                    {item}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="game" className="section game-section">
        <div className="game-header">
          <h2 className="section-title">
            Game<span>.</span>
          </h2>
          <p className="game-description">
            軽く作ったゲームです。是非クリアしてみてください。
            ゲーム単体は
            <a href="/games/homepagegame">ここ</a>
            にあります。
          </p>
        </div>

        <div className="game-container">
          <GameCanvas />
        </div>
      </section>

      <section id="contact" className="section contact">
        <h2>
          Contact<span>.</span>
        </h2>

        <div className="contact-links">
          <a href="mailto:bucheapp@bucheapp.com" className="contact-button">
            <span>Email</span>
            <span>bucheapp@gmail.com ↗</span>
          </a>

          <a
            href="https://github.com/bucheapp"
            target="_blank"
            rel="noopener noreferrer"
            className="contact-button"
          >
            <span>GitHub</span>
            <span>github.com/bucheapp ↗</span>
          </a>
        </div>
      </section>

      <footer className="footer">
        <a href="#" className="logo">bucheapp</a>

        <span>
          © {new Date().getFullYear()} BUCHEAPP
        </span>
      </footer>
    </main>
  );
};

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/games/homepagegame"
          element={
            <div className="game-only">
              <GameCanvas />
            </div>
          }
        />
        <Route path="*" element={<HomePage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
