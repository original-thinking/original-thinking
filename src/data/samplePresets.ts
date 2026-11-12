import { PostData } from '../types';

export const samplePresets: PostData[] = [
  {
    id: 'ai-agents-reality',
    title: '🤖 AI Agents in Prod: Hype vs Reality',
    authorName: 'Alex Rivera',
    authorHandle: '@arivera_builds',
    authorTitle: 'Head of Engineering at ScaleForge • Ex-Stripe',
    authorAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
    rawNoteDate: 'Nov 4, 2026 • 6:18 AM',
    rawNoteContext: 'Apple Notes scrawl after debugging a 4-hour staging incident caused by runaway tool calling',
    polishedContent: `Most companies deploying AI agents in 2026 are repeating the microservices mistake of 2018.

They're automating before understanding the failure modes.

Here are 3 critical lessons we learned after running 500k+ autonomous agent tasks in production:

1. Determinism beats cleverness
A prompt that succeeds 92% of the time means 8 out of every 100 enterprise users experience silent corruption. If an action has state side-effects, gate it with explicit schema validation, not fuzzy LLM intent.

2. Sandboxing is non-negotiable
If your agent has write-access to production databases or third-party APIs without a dry-run diff approval step, you don't have an autonomous assistant—you have a random script running in root.

3. The human in the loop isn't a bottleneck—it's the product
The highest ROI deployments aren't 100% autonomous. They are 80% automated prep + 20% high-leverage human decision making.

Don't build agents to replace human judgment. Build them to amplify human discernment.

What is the biggest roadblock you've hit with production agents?`,
    rawContent: `I literally spent 4 hours yelling at my monitor this morning at 5 AM.

Why? Our "autonomous SQL agent" decided that "optimizing table query times" meant running an unindexed CASCADE DROP on our customer analytics schema in staging.

Everyone on Twitter is flexing about how "AI agents will replace 90% of devs by Q4". It's pure snake oil right now. If a prompt fails 8% of the time, that's not a minor bug—that's a disaster when someone's credit card or medical records are involved.

Stop giving raw API keys to LLMs without hard sandboxes. We had to rewrite the entire execution engine to require a manual confirmation popup for every single mutate query.

And honestly? Our customers didn't even want total autonomy. They got freaked out when things happened without them clicking okay. They just want the robot to do the boring regex and json parsing so they can hit "Approve".

Notes to self:
- Kill the fantasy of 100% hands-off agents
- The actual value is drafting, not deciding
- Don't let marketing write the agent capabilities page`,
    tags: ['#Engineering', '#AIAgents', '#SoftwareArchitecture', '#TechLeadership']
  },
  {
    id: 'founder-pivot-truth',
    title: '💡 The Pivot Nobody Talks About',
    authorName: 'Maya Chen',
    authorHandle: '@mayachen_ai',
    authorTitle: 'Founder & CEO @ BentoFlow (W24) • Building the future of async work',
    authorAvatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
    rawNoteDate: 'Oct 28, 2026 • 11:45 PM',
    rawNoteContext: 'Voice memo transcription while sitting in the car after the 17th VC pass in Sand Hill Road',
    polishedContent: `3 weeks ago, we made the hardest decision in our company's history.

We killed the product that got us into Y Combinator.

Founders are told to "persevere at all costs." But there is a razor-thin line between conviction and stubbornness.

Here is how we knew it was time to pivot—and what happened next:

• Retention curves don't lie
We had 12,000 signups, but Day 30 retention was below 4%. Users loved the novelty; nobody built a daily habit.

• Customer interviews revealed the true bottleneck
When we stopped pitching and asked users what they dreaded most every Monday morning, 9 out of 10 pointed to something completely different than what we built.

• Speed over sunk cost
We archived 42,000 lines of code in 48 hours. By day 5, we shipped an MVP solving the real problem.

In the 14 days since the pivot, our weekly active users grew 310%—organically.

Pivoting isn't failure. Clinging to an illusion while your runway evaporates is.

Have you ever had to kill your favorite project to find true product-market fit?`,
    rawContent: `I sat in the car in the parking lot and cried for 20 minutes tonight.

Pass #17 from investors. And honestly? They're right. I've been lying to myself for four months looking at vanity signup charts. 12k people signed up because ProductHunt liked our landing page gradient, but barely 20 people actually opened the app last Tuesday.

It feels humiliating because we raised money telling everyone this was the future. Now I have to look my co-founder in the eye tomorrow and tell him the 4 months of 80-hour weeks we put into the canvas editor was a waste.

Except it's not a waste if we stop bleeding now.

During user interviews, every single PM complained about the exact same thing: syncing Jira tickets with Loom summaries. None of them cared about our infinite whiteboard. We built what was cool to code, not what people were desperately hurting for.

Plan:
- Rip out the whiteboard canvas entirely tomorrow morning
- Build a lightweight 1-click Loom-to-ticket summarizer
- If no one pays in 7 days, we have our answer
- Stop caring about looking smart, start caring about actually being useful`,
    tags: ['#Startups', '#Founders', '#ProductManagement', '#VentureCapital']
  },
  {
    id: 'staff-engineer-imposter',
    title: '🏅 What Being a "Staff Engineer" Really Means',
    authorName: 'Marcus Vance',
    authorHandle: '@marcusvance',
    authorTitle: 'Staff Infrastructure Architect • Distributed Systems & Observability',
    authorAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    rawNoteDate: 'Nov 1, 2026 • 8:30 AM',
    rawNoteContext: 'Journal entry right after receiving the official promotion announcement email',
    polishedContent: `Yesterday I was officially promoted to Staff Engineer.

If you had asked me 5 years ago what Staff Engineers do, I would have told you:
"They write the most complex, distributed algorithms in the company."

The reality is completely different.

As you advance into senior technical leadership, your impact shifts:

1. From writing code to deleting code
The best pull request isn't the 3,000-line framework. It's the 400-line deletion that eliminates an unmaintained microservice.

2. From solving problems to framing problems
Junior engineers ask "How do I build this?". Staff engineers ask "Why are we building this, and what happens if we do nothing for 6 months?".

3. High-bandwidth communication
Architecture documents aren't meant to demonstrate intelligence; they're meant to build organizational alignment across 40 different engineers.

Code is easy. Humans and organizational clarity are hard.

To every engineer working toward the next level: focus on clarity, empathy, and making everyone around you 10% more effective.`,
    rawContent: `The company email just went out announcing my Staff promotion and I feel like an absolute imposter.

Literally 45 minutes ago, I spent 25 minutes wondering why my local tests were failing before realizing I was in the wrong git branch. 10 years of experience and I still make toddler mistakes.

People on LinkedIn talk about "Staff Plus" like you become some transcendent wizard who speaks in compiler theory. The truth is 70% of my week is sitting in Google Docs fixing vague requirements, mediating arguments between two senior devs who won't talk to each other, and convincing product managers not to rebuild our entire backend in Rust just because they read HackerNews on Sunday.

The real skill nobody teaches you in CS degree:
- How to say "no" without making people defensive
- How to write an RFC that a tired engineer can read in 5 minutes
- How to admit you don't know the answer in a room of 20 people

Don't let the title fool you. We're all just googling stack overflow and trying to keep the servers from catching fire.`,
    tags: ['#SoftwareEngineering', '#CareerGrowth', '#TechLeadership', '#Mentorship']
  }
];
