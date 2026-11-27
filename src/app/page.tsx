import Link from "next/link";
import GeneratorForm from "@/components/GeneratorForm";
import RecentDecks from "@/components/RecentDecks";

export default function Home() {
  return (
    <>
      <header className="app-header">
        <Link href="/" className="brand">
          <span className="brand-mark">D</span> DeckCraft.ai
        </Link>
        <span className="pill">Free to use</span>
      </header>
      <section className="hero">
        <h1>
          Type a topic. Get a <em>designed</em> presentation.
        </h1>
        <p>
          DeckCraft writes the story, picks a layout for every slide and generates an image that matches each
          slide’s content.
        </p>
      </section>
      <GeneratorForm />
      <RecentDecks />
    </>
  );
}
