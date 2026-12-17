# Shaadi Zone Planner: Workflow

> Ye design proposal hai (Assumption). Abhi kuch build ya test nahi hua.

**One line:** Planner apni bhasha me mehmaanon ke baare me batata hai, app rishte aur zaroorat samajhta hai, aur batata hai kaun si tables kiske liye reserve karni hain aur kyun.

## 1. Poora flow

```mermaid
flowchart TD
    A[Venue: tables, stage, gate, buffet drag karo] --> D
    B[Mehmaan: Hinglish text ya CSV] --> C[LLM: rishte aur zaroorat nikaalo]
    C --> H{Planner confirm kare}
    H -- Badlo --> C
    H -- Sahi hai --> D[Solver: hard rules, phir score, phir swap]
    D --> E[LLM: har table ka reason likhe]
    E --> F[Naksha + reserved list]
    F --> G{Koi change?}
    G -- Haan, text me --> C
    G -- Nahi --> L[Lock + share link]
```

## 2. LLM kahan, code kahan

| Kaam | Kaun | Kyun |
|---|---|---|
| "Nani ke ghutne me dard" ko samajhna | LLM | Matlab samajhna hai |
| Rishta, side, zaroorat nikaalna | LLM | Free text messy hota hai |
| Samajh na aaye to sawaal poochna | LLM | Guess nahi karna |
| Capacity, table chunna | Solver | Ginti pakki honi chahiye |
| Reason ko simple bhasha me likhna | LLM | Solver ke facts se hi |
| Final haan | Planner | HITL |

## 3. Semantic layer

**Input**

> "Dulhan ki nani aur unki behen aa rahi hain, nani zyada chal nahi sakti. Chacha aur mama ki banti nahi. Ladke ke papa ke office wale 15 log aayenge."

**LLM output**

```json
{
  "households": [
    {"id": "h1", "label": "Nani + behen", "side": "bride", "count": 2,
     "needs": ["elder", "low_mobility"]},
    {"id": "h2", "label": "Chacha parivaar", "side": null, "count": null, "needs": []},
    {"id": "h3", "label": "Mama parivaar", "side": null, "count": null, "needs": []},
    {"id": "h4", "label": "Office colleagues", "side": "groom", "count": 15,
     "needs": []}
  ],
  "relations": [{"a": "h2", "b": "h3", "type": "avoid"}],
  "questions": ["Chacha aur mama ke parivaar me kitne log hain, aur kis side se?"]
}
```

**Needs se rules (ye mapping code me, planner badal sakta hai)**

| Tag | Rule | Type |
|---|---|---|
| `low_mobility` | Entry ya washroom se zyada door nahi | Hard |
| `avoid` | Alag table, aur jitna door ho sake | Hard + soft |
| `elder` | Speaker aur gate se door | Soft |
| `close_family` | Stage ke paas | Soft |
| Same `side` | Aas-paas | Soft |

## 4. Solver

1. **Hard rules:** capacity, avoid, mobility. Ye kabhi nahi tootenge.
2. **Pehla plan:** sabse mushkil household pehle rakho.
3. **Score:** door-paas + same side saath + ek parivaar ki tables saath + purane plan se kam hilana.
4. **Swap:** do households badlo, score behtar ho to rakho. Fixed time tak chalao.
5. **Na ho paaye:** jhootha plan mat do. Batao kaun sa rule atka.

## 5. Input aur output

| Input | Type |
|---|---|
| Venue | Form + drag-drop |
| Mehmaan | Text ya CSV (`name,count,side,note`) |
| Change | Text: "nani ki 2 aur saheliyan aayengi" |

**Output**

| Table | Kiske liye | Reason |
|---|---|---|
| T3 | Nani + behen | Entry paas, speaker se door |
| T5, T6 | Office colleagues | Groom side ke paas |
| Baaki | Free seating | Koi rule nahi |

Replan pe: "Sirf 1 household hilega", purana aur naya table dikhao.

## 6. AWS

```mermaid
flowchart LR
    UI[Next.js on Amplify] --> API[API Gateway]
    API --> P[Lambda: parse, Strands Agents]
    P --> BR[Bedrock]
    API --> S[Lambda: solver, Python]
    P --> DB[(DynamoDB)]
    S --> DB
```

| API | Kaam |
|---|---|
| `POST /events/{id}/parse` | Text se JSON draft |
| `PUT /events/{id}/confirm` | Planner ka approved data |
| `POST /events/{id}/solve` | Plan banao ya replan |
| `POST /events/{id}/lock` | Share link |

## 7. Jeetne ke liye proof

- 20 messy Hinglish sentences ka test set banao. Kitne sahi samjhe, wo number writeup me likho.
- 400 mehmaan pe solver chalao: hard rule violations aur time dikhao.
- Greedy aur swap wale plan ka score compare karo.
- Kisi asli planner ya ghar wale ka feedback lo.

## 8. Timeline

| Din | Kaam | Done kab |
|---|---|---|
| Thu 17 | JSON schema, solver | 400 mehmaan pe 0 hard violation |
| Fri 18 | LLM parse + confirm screen, deploy | Text se plan ban jaaye |
| Sat 19 | Naksha, replan, testing | End to end chale |
| Sun 20 | Video (3 min se kam), writeup | Raat 12 se pehle submit |

**Cut karna pade to is order me:** share link, CSV, LLM reason. Parse + confirm + solver + replan kabhi mat kaatna.

## 9. Video script

1. Problem: nani, chacha-mama, 400 log (20 sec)
2. Hinglish me likho, app samjhe, confirm karo (60 sec)
3. Naksha aur reasons (40 sec)
4. Last-minute change, sirf 1 household hila (40 sec)
5. AWS diagram aur test numbers (20 sec)
