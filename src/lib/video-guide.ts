export const setup = [
  "Open http://127.0.0.1:3180/demo in a regular Chrome window. If it is offline, run npm.cmd run demo:video in the project directory. Each restart creates a new fictional case and password. Keep the terminal open.",
  "Record the homepage and login screen first. Sign in as Kavitha using 9000000001 and the current six-digit code in the development inbox. Never record typing the code. No SMS is sent.",
  "Open the same guide in an Incognito window. Sign in there as TEST-OFFICE using the temporary password under Demo access. Keep the regular window for Kavitha. The two windows have independent sessions.",
  "Use the scene links to open and warm up each screen in the matching window. Find Orchard, survey 125/2A. The case already contains the documents, an objection, two plans, an inspection and a published PDF. Do not submit, edit or republish it.",
  "Set Chrome to 100% zoom, hide personal tabs and notifications, and capture a 1920 × 1080 window at 30 fps. Keep the guide off camera. Use the rehearsal clock to practise or print the shot list.",
  "Record each scene separately with a second of stillness at each end. Read the narration at a relaxed pace. Trim the clips to the listed times, add captions and export one 03:00 H.264 MP4. Check that no passwords, OTPs, invitation tokens or real records are visible.",
];
export const scenes = [
  {
    at: 0,
    title: "One property, two extents",
    role: "Public",
    path: "/",
    shot: "Open the home page. Switch English to Tamil and back. Scroll to the eight service cards, then point to Inheritance & Name Update.",
    say: "Kavitha wants to update her late father’s land records. Two documents disagree. In English or Tamil, e-Nizha Thozhan helps her find out why.",
  },
  {
    at: 12,
    title: "Sign in and see the case",
    role: "Citizen",
    path: "/citizen/login",
    shot: "Cut from the registration form to the mobile login field. Cut past verification to the dashboard. Pause on properties, requests, documents and action items.",
    say: "Kavitha signs in with a one-time code. Her dashboard brings together her properties, applications, document vault and tasks that still need attention.",
  },
  {
    at: 24,
    title: "Find the right parcel",
    role: "Citizen",
    path: "/citizen/properties/new?service=boundary-verification",
    shot: "In Fictional scenario choose 145, then 145/1B to show subdivision selection. Cut to My Properties and show the saved Orchard record, 125/2A. Do not save the separate example.",
    say: "A survey number can have several subdivisions. The search shows the choices. For this request, Kavitha opens her saved property, survey one twenty-five, subdivision two A.",
  },
  {
    at: 37,
    title: "Trace the grievance",
    role: "Citizen",
    path: "/citizen/applications/{aid}",
    shot: "Start with New Request and the Inheritance & Name Update checklist. Cut to the saved reference. Show Documents, the missing legal heir certificate, Requests and Responses, and Activity History.",
    say: "Each service has its own checklist. Kavitha links three records to her inheritance request. She can see the missing legal heir certificate, respond to questions and track the review.",
  },
  {
    at: 53,
    title: "Check the source documents",
    role: "Citizen",
    path: "/intelligence?scope={aid}&doc={doc}",
    shot: "Show the Vault upload control, then zoom the patta. Open Compare or select documents and add the sale deed. Show the area readings and a source page. Cut to Nizha AI.",
    say: "Tamil OCR and Nizha AI help Kavitha check her records. The patta shows two point five acres. The deed shows two point seven five. That’s a twenty-five-cent gap.",
  },
  {
    at: 69,
    title: "Bring the family into the review",
    role: "Citizen",
    path: "/citizen/family",
    shot: "Fit the family tree and open Arun Kumar’s card. Close the drawer. Scroll to Family participation, show the invitation history and Arun’s objection about access.",
    say: "Three generations appear in the family tree. A private invitation lets Arun review a proposal. He objects because the family needs a shared path. Participation alone decides no legal rights.",
  },
  {
    at: 85,
    title: "Check the boundary",
    role: "Citizen",
    path: "/citizen/family",
    shot: "Under Property workspace select Survey. Zoom the map, open Vertices, and select the patta beside the map. Point to the source label and area comparison. Keep GPS off.",
    say: "Kavitha compares the records with a draft boundary. The map calculates area and perimeter, and labels the source. The illustrative square is not an official survey.",
  },
  {
    at: 100,
    title: "Compare two plans",
    role: "Citizen",
    path: "/citizen/family",
    shot: "Select Partition. Scroll to Compare saved scenarios. Restore A and then B. Point to the colored portions, common area and PDF export. Use the saved plans, not the default participant selection.",
    say: "Five equal portions give fifty cents each. Reserving five cents for a shared path leaves forty-nine cents per person. The family can compare both plans before asking for a formal subdivision.",
  },
  {
    at: 115,
    title: "Follow the investigation",
    role: "Department",
    path: "/department/applications/{aid}?tab=2",
    shot: "Switch to the officer window. Start on the dashboard and application queue, then open AI Investigation. Show the completed agent graph, Agent Findings, Ownership Timeline and the case assistant.",
    say: "On the department side, the reviewer follows the investigation from documents to family and survey checks. Each finding can be checked against the evidence, the transaction timeline and the recorded steps.",
  },
  {
    at: 132,
    title: "Review risk and inspect",
    role: "Department",
    path: "/department/applications/{aid}?tab=10",
    shot: "Cut from the Risk & Conflict Centre to Risk Assessment. Point to a comparison or evidence reference. Click Review Decisions, then Inspection in the property workspace. Expand EVIDENCE_SUBMITTED to show the simulated measurement and discrepancy.",
    say: "The department checks for duplicate claims and conflicting records. Officers can assign an inspection and review measurements against the evidence. Here the simulated inspection flags the same twenty-five-cent difference.",
  },
  {
    at: 149,
    title: "Separate review from release",
    role: "Department",
    path: "/department/applications/{aid}?tab=8",
    shot: "In Recommendations, show Internal PDF and the separate citizen-facing Reports editor. Click Generate editable draft and Preview PDF, then show the two approval boxes. Do not tick or publish. Cut to Activity Log.",
    say: "The officer keeps internal findings separate from the citizen report. A preview and checklist come before release. The officer remains responsible for publication, and the activity log preserves the review history.",
  },
  {
    at: 165,
    title: "Return the result to Kavitha",
    role: "Citizen",
    path: "/citizen/reports",
    shot: "Return to the regular window. Show Notifications and Reports. Download the published v1 PDF, show the Tamil and English next steps, then hold the closing frame for two seconds.",
    say: "Kavitha receives a notification and downloads the reviewed report. Her next steps are clear. Gather the missing relationship evidence and request an authorized survey before changing the records.",
  },
];
export const clockText = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
export const range = (i: number) =>
  clockText(scenes[i].at) + " – " + clockText(scenes[i + 1]?.at ?? 180);
