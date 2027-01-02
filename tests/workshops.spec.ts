import { test, expect, type Page } from "@playwright/test";
const mobile = false;
const id = "8a177418-ab70-42a0-a8a3-11492a132c88";
const detail = mobile ? "/workshops?id=" + id : "/workshops/" + id;
async function setup(page: Page, role = "student", enabled = true) {
  const state = {
    coverExample:false,guide:undefined as Record<string,string>|undefined,
    includePast:false,delayed:false,
    board:false,replies:0,polls:0,
    insights:false,feedback:false,track:false,visitor:'',conversion:'',
    recovery:false,
    writes: [] as string[], tools:false, mobileContact:true, checked:false, contact:undefined as unknown,
    joined: false,
    startsAt: "2035-01-10T11:30:00Z",
    passEnabled: false,
    poster: "",
    open: true,
    fail: false,
    full: false,
    publicLink: false,
    live:false,
    paid: false,
    payments: false,
    hosting: true,
    paidHosting: false,
    payState: "",
    unsafe: false,
    publication: {},
  };
  if (role)
    await page.addInitScript(
      (m) =>
        (m ? sessionStorage : localStorage).setItem("oqupy_refresh", "test"),
      mobile,
    );
  await page.route(
    "http://127.0.0.1:" + (mobile ? "4402" : "4400") + "/api/v1/**",
    async (route) => {
      const path = new URL(route.request().url()).pathname.slice(7);
      const send = (json: unknown, status = 200) =>
        route.fulfill({ status, json });
      if (path === "/auth/refresh") return send({ accessToken: "session" });
      if (path === "/auth/me")
        return send({
          id: "member",
          name: "Member",
          role,
          phone: null,
          email: "member@example.test",
        });
      if (path === "/features")
        return send({
          community: { enabled: false, revision: 1 },
          workshops: {
            enabled,
            revision: 2,
            livePayments:state.live,
            payments: state.payments,
            hosting: state.hosting,
            paidHosting: state.paidHosting,
          },
        });
      if (path.startsWith("/workshops/" + id + "/payments")) {
        const row = () => ({
          id: "attempt",
          name: "Member",
          state: state.payState,
          amount: 49900,
          reference: "pay_example",
          expiresAt: "2035-01-01T00:00:00Z",
        });
        if (route.request().method() === "GET")
          return send(state.payState ? [row()] : []);
        if(path.endsWith('/verify')){
          expect(route.request().postDataJSON()).toEqual({razorpay_order_id:'order_checkout',razorpay_payment_id:'pay_checkout',razorpay_signature:'a'.repeat(64)});
          state.writes.push('verify');
          if(state.fail)return send({},503);
          if(state.delayed)return send(row());
          state.payState='paid';
          state.joined=state.passEnabled=true;
          return send(row());
        }
        if(path.endsWith('/payments'))expect(route.request().postDataJSON().checkout).toBe('standard');
        if (state.live && !path.endsWith('/check')) {
          const body=route.request().postDataJSON();
          expect(body).toMatchObject({confirm:true,livePayment:true,amountPaise:49900});
          state.contact=body.contact;
        } else expect(route.request().postDataJSON()).toEqual({ confirm: true,...(path.endsWith("/payments")?{checkout:"standard",contact:{mobile:"+919876543210",futureWhatsapp:false}}:{}) });
        if (path.endsWith("/check")) {
          state.writes.push("check");
          if (state.fail) return send({}, 503);
          state.joined = true;
          state.payState = "paid";
          return send(row());
        }
        if (path.endsWith("/refund")) {
          state.writes.push("refund");
          if (state.fail) {
            state.payState = "refunding";
            return send({}, 503);
          }
          state.payState = "refunded";
          return send(row());
        }
        state.payState = "pending";
        state.writes.push("start");
        if(state.live)return send({...row(),checkout:{key:'rzp_live_fixture',orderId:'order_checkout',currency:'INR'}});
        return send({
          ...row(),
          url: state.unsafe
            ? "https://rzp.io.evil.example/test"
            : "https://rzp.io/i/fixture",
        });
      }
      if(path.endsWith('/request-feedback')){
        state.writes.push('request');
        if(state.fail)return send({},409);
        return send({qr:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',checkedIn:1,responses:0},201);
      }
      if(path.endsWith('/feedback-progress')){
        state.polls++;
        return send({checkedIn:1,responses:state.replies});
      }
      if(path.endsWith('/check-in')){
        expect(route.request().postDataJSON()).toEqual({attendanceId:id});
        state.writes.push('check-in');
        if(state.fail)return send({},409);
        state.checked=true;
        return send({name:'Asha',alreadyCheckedIn:false});
      }
      if(path.endsWith('/details')){
        state.publication=route.request().postDataJSON();
        state.writes.push('edit');return send({revision:1});
      }
      if(path.endsWith('/resend')){state.writes.push('resend');return send({queued:true},201);}
      if(path.endsWith('/contact')){
        expect(route.request().postDataJSON()).toEqual({remove:true});
        state.writes.push('remove');return send({updated:true});
      }
      if(path.endsWith('/insights'))return send({converted:1,sources:[{source:'Instagram',visitors:4,views:6}],reviews:[{rating:5,feedback:'Loved the warmup'}]});
      if(path.endsWith('/remove')){
        expect(route.request().postDataJSON()).toEqual({attendanceId:id});
        state.writes.push('release');
        return send({ok:true});
      }
      if(path.endsWith('/feedback')){
        expect(route.request().postDataJSON()).toEqual({rating:4,feedback:'Great class'});
        return send({},state.fail?409:201);
      }
      if(path.endsWith('/visit')){
        const body=route.request().postDataJSON();
        expect(body).toEqual({visitor:expect.any(String),source:mobile?'App':'WhatsApp'});
        state.visitor=body.visitor;
        return send({ok:true});
      }
      const item = {
        guide: state.guide,
        feedbackWindow:state.board?'scheduled':undefined,
        insights:state.insights,feedbackStatus:state.feedback?'ready':undefined,trackVisit:state.track&&!state.joined,
        ...(state.recovery?{guide:{bio:'Dance instructor',bring:'Water bottle',instagram:'openbee_'},passEmail:'sent',preferences:{mobile:'+919123456789',editable:true,futureWhatsapp:true}}:{}),
        poster: state.poster,
        external:true,attendance:state.tools && role==='instructor', editRevision:state.tools && role==='instructor'?0:undefined,
        mobileContactAllowed:state.mobileContact,
        contactAllowed:role==='student' && !state.joined,
        publicLink: state.publicLink,
        id,
        title: state.coverExample ? "2027 Naa Ready" : "Jazz basics",
        category: state.coverExample ? "Filmy" : "Dance",
        level: state.coverExample ? "Open style" : "Beginner",
        description: "Bring water",
        fee: state.paid ? 499 : 0,
        livePayment:state.live,
        testPayment: state.paid && !state.live,
        capacity: 8,
        going: state.full ? 8 : 1,
        host: "Host",
        venue: "Community Hall",
        startsAt: state.startsAt,
        checkedIn: state.joined && state.checked,
        minutes: 90,
        open: state.open,
        hosting: role === "instructor",
        joined: state.joined,
        pass: state.passEnabled
          ? {
              name: "Asha",
              code: "AB12CD34",
              qr: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
            }
          : undefined,
        cancelled: false,
      };
      if (path === "/workshops/venues")
        return send([
          {
            id,
            studioName: "Room A",
            durationHours: 1,
            dateTime: item.startsAt,
          },
        ]);
      if (path.endsWith("/roster"))
        return send([
          {
            attendanceId:state.tools?id:undefined,checkedInAt:state.checked?item.startsAt:null,joinedAt: item.startsAt,
            student: { name: "Asha", email: "asha@example.test" },
          },
        ]);
      if (path === "/workshops" && route.request().method() === "POST") {
        state.publication = route.request().postDataJSON();
        state.writes.push("publish");
        return send({ id }, 201);
      }
      if(state.includePast && path==='/workshops/mine')return send([{...item,id:'past',title:'Old session',startsAt:'2020-01-01T00:00:00Z'},item]);
      if (path === "/workshops" || path === "/workshops/mine")
        return send(
          path.endsWith("mine") && !item.hosting && !item.joined ? [] : [item],
        );
      if (path === "/workshops/" + id) {
        if (route.request().method() === "PATCH") {
          state.conversion=route.request().postDataJSON().visitor;
          state.contact=route.request().postDataJSON().contact;
          const { action } = route.request().postDataJSON();
          state.writes.push(action);
          if (state.fail) return send({}, 409);
          if (action === "close") state.open = false;
          if (action === "join" || action === "leave")
            state.joined = action === "join";
          return send({ id });
        }
        return send(item);
      }
      return send({}, 404);
    },
  );
  return state;
}
const click = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true }).click();
test("register, review and keep a confirmed seat", async ({ page }) => {
  const state = await setup(page);
  await page.goto(detail);
  await click(page, "Register");
  await click(page, "Go back");
  expect(state.writes).toEqual([]);
  await click(page, "Register");
  await page.getByLabel("Mobile number", {exact:true}).fill("9876543210");
  await click(page, "Confirm registration");
  await expect(page.getByText(/Registration confirmed/)).toBeVisible();
  await expect(page.getByRole('button',{name:'Withdraw'})).toHaveCount(0);
  await expect(page.getByText(/Your spot is saved/)).toBeVisible();
  expect(state.writes).toEqual(['join']);
});
test("failed join refreshes without replay or false success", async ({
  page,
}) => {
  const state = await setup(page);
  state.fail = true;
  await page.goto(detail);
  await click(page, "Register");
  await page.getByLabel("Mobile number", {exact:true}).fill("9876543210");
  await click(page, "Confirm registration");
  await expect(page.getByText(/Could not confirm/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Register", exact: true }),
  ).toBeVisible();
  expect(state.writes).toEqual(["join"]);
});
test("disabled flag keeps registrations read-only", async ({
  page,
}) => {
  const state = await setup(page, "student", false);
  state.joined = true;
  await page.goto(detail);
  await expect(page.getByRole('button',{name:'Withdraw'})).toHaveCount(0);
  await expect(page.getByText(/Your spot is saved/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Register" })).toHaveCount(0);
});
test("full workshop has no registration or roster", async ({ page }) => {
  const state = await setup(page);
  state.full = true;
  await page.goto(detail);
  await expect(page.getByText("Full", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Register" })).toHaveCount(0);
  await expect(page.getByText(/asha@/)).toHaveCount(0);
});
test("host publishes external venue in IST, sees roster and confirms closure", async ({
  page,
}) => {
  const state = await setup(page, "instructor");
  let venueRequests = 0;
  let resume!: () => void;
  const blocked = new Promise<void>((resolve) => { resume = resolve; });
  page.on('request', (r) => {
    if (r.url().endsWith('/workshops/venues')) venueRequests++;
  });
  await page.route('**/workshops', async (route) => {
    if (route.request().method() === 'POST') await blocked;
    await route.fallback();
  });
  await page.goto("/workshops");
  await click(page, "Host a workshop");
  for (const [name, v] of [
    ["Workshop title", "Jazz basics"],
    ["Category", "Dance"],
    ["About this workshop", "Bring water"],
    ["Venue name", "Community Hall"],
    ["Seats", "8"],
    ["Date (", "2035-01-10"],
    ["Start in IST", "17:00"],
  ])
    await page.getByLabel(name).fill(v);
  await expect(page.getByText(/before you publish/i)).toBeVisible();
  await expect(page.getByText('8 spots · Free')).toBeVisible();
  await page.getByText(/Song, map & instructor/).click();
  await page.getByLabel("YouTube song link").fill("https://youtu.be.example.org/szvt1vD0Uug");
  await click(page, "Publish workshop");
  await expect(page.getByText("Check the YouTube song link.")).toBeVisible();
  await page.getByLabel("YouTube song link").fill("https://www.youtube.com/watch?v=szvt1vD0Uug&si=test");
  await page.getByLabel("Song title and film").fill("Naa Ready · Leo");
  expect(state.writes).toEqual([]);
  await click(page, "Publish workshop");
  try {
    await expect(page.getByText('Publishing…', { exact: true })).toBeVisible();
    expect(venueRequests).toBe(0);
  } finally {
    resume();
  }
  await expect(page.getByText(/asha@example.test/)).toBeVisible();
  expect(state.publication).toMatchObject({
    guide: {songUrl:"https://youtu.be/szvt1vD0Uug",songTitle:"Naa Ready · Leo"},
    venue: "Community Hall",
    fee: 0,
    capacity: 8,
    startsAt: "2035-01-10T11:30:00.000Z",
  });
  await click(page, "Close registration");
  await click(page, "Confirm close registration");
  await expect(
    page.getByRole("button", { name: "Open registration" }),
  ).toBeVisible();
  expect(state.writes).toEqual(["publish", "close"]);
});
test("public invite keeps the exact workshop through sign-in", async ({
  page,
}) => {
  (await setup(page, "")).publicLink = true;
  await page.goto(detail);
  const link = page.getByRole("link", { name: "Sign in to register" });
  await expect(link).toHaveAttribute(
    "href",
    "/login?next=" + encodeURIComponent(detail),
  );
});
test("linking a confirmed booking omits client venue and dates", async ({
  page,
}) => {
  const state = await setup(page, "instructor");
  await page.goto("/workshops");
  await click(page, "Host a workshop");
  await click(page, "Use an existing booking");
  await page.getByRole("combobox", { name: "Venue" }).selectOption(id);
  await expect(page.getByLabel("Venue name")).toHaveCount(0);
  for (const [name, v] of [
    ["Workshop title", "Jazz basics"],
    ["Category", "Dance"],
    ["About this workshop", "Bring water"],
    ["Seats", "8"],
  ])
    await page.getByLabel(name).fill(v);
  await click(page, "Publish workshop");
  await expect(page.getByText(/asha@example.test/)).toBeVisible();
  expect(state.publication).toMatchObject({ bookingId: id, capacity: 8 });
  expect(state.publication).not.toHaveProperty("venue");
  expect(state.publication).not.toHaveProperty("startsAt");
});
test("host cannot accidentally cancel when reviewing workshop actions", async ({
  page,
}) => {
  const state = await setup(page, "instructor");
  await page.goto(detail);
  await click(page, "Cancel workshop");
  await expect(page.getByText(/cannot be undone/)).toBeVisible();
  await click(page, "Go back");
  expect(state.writes).toEqual([]);
  await expect(
    page.getByRole("button", { name: "Close registration" }),
  ).toBeVisible();
});
test("off blocks publishing and hides discovery cards", async ({ page }) => {
  const state = await setup(page, "instructor", false);
  await page.goto("/workshops");
  await expect(
    page.getByRole("heading", { name: "My workshops" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Coming up" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Jazz basics/ })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Host a workshop" }),
  ).toHaveCount(0);
  expect(state.writes).toEqual([]);
});
test("reserve privately, resume after approval, publish only on explicit confirmation", async ({
  page,
}) => {
  await page.clock.install({ time: Date.parse("2030-01-07T02:00:00Z") });
  const state = await setup(page, "instructor");
  const studio = {
    id,
    name: "Dance room",
    location: "Bengaluru",
    price: "1200",
    type: ["Dance"],
    amenities: [],
    images: [],
    cancellationPolicy: 12,
  };
  const base = "http://127.0.0.1:" + (mobile ? "4402" : "4400") + "/api/v1";
  await page.route(base + "/studios?*", (route) =>
    route.fulfill({ json: { data: [studio], total: 1 } }),
  );
  await page.route(base + "/studios/*/availability?*", (route) =>
    route.fulfill({
      json: {
        date: "2030-01-07",
        operationalHours: { open: "09:00", close: "12:00" },
        busy: [],
      },
    }),
  );
  let pending = true,
    draft = true;
  await page.route(base + "/workshops/request", (route) => {
    const body = route.request().postDataJSON();
    state.writes.push("request");
    state.publication = body;
    return route.fulfill({
      status: 201,
      json: {
        id,
        booking: {
          id: "booking",
          bookedBy: "member",
          isPublic: false,
          studioId: id,
          status: "AwaitingApproval",
          dateTime: body.dateTime,
          durationHours: body.durationHours,
          eventName: body.title,
        },
      },
    });
  });
  await page.route(base + "/workshops/" + id, (route) => {
    if (route.request().method() === "PATCH") {
      state.writes.push(route.request().postDataJSON().action);
      draft = false;
      return route.fulfill({ json: { id } });
    }
    return route.fulfill({
      json: {
        id,
        title: "Jazz basics",
        draft,
        awaitingApproval: pending,
        venue: studio.name,
        level: "Open",
        category: "Dance",
        host: "Member",
        description: "Bring water",
        minutes: 60,
        startsAt: "2030-01-07T03:30:00Z",
        hosting: true,
        cancelled: false,
        open: !draft,
        fee: 0,
        capacity: 8,
        going: 0,
      },
    });
  });
  await page.goto("/workshops");
  await click(page, "Host a workshop");
  await click(page, "Book a studio");
  await page.getByRole("button", { name: /Dance room/ }).click();
  for (const [name, v] of [
    ["Workshop title", "Jazz basics"],
    ["Category", "Dance"],
    ["About this workshop", "Bring water"],
    ["Seats", "8"],
  ])
    await page.getByLabel(name).fill(v);
  await click(page, "Choose studio time");
  await expect(
    page.getByText("Open for student enrollment after approval"),
  ).toHaveCount(0);
  if (mobile) {
    await page
      .getByRole("combobox", { name: "Start time", exact: true })
      .selectOption("09:00");
    await page
      .getByRole("combobox", { name: "End time", exact: true })
      .selectOption("10:00");
    await click(page, "Review booking");
  } else {
    await page.getByLabel("Date", { exact: true }).fill("2030-01-07");
    await click(page, "9:00 AM");
  }
  expect(state.writes).toEqual([]);
  await page
    .getByRole("button", {
      name: mobile ? "Send booking request" : /Request booking/,
    })
    .click();
  await expect(
    page.getByText("Awaiting studio approval", { exact: true }),
  ).toBeVisible();
  expect(state.publication).toMatchObject({
    title: "Jazz basics",
    studioId: id,
    capacity: 8,
    durationHours: 1,
    dateTime: "2030-01-07T03:30:00.000Z",
  });
  await expect(
    page.getByRole("button", { name: "Publish workshop" }),
  ).toHaveCount(0);
  pending = false;
  await click(page, "Refresh booking status");
  await click(page, "Publish workshop");
  expect(state.writes).toEqual(["request"]);
  await click(page, "Confirm publish workshop");
  await expect(page.getByText(/Workshop published/)).toBeVisible();
  expect(state.writes).toEqual(["request", "publish"]);
});

test("paid workshop cannot bypass checkout and a return alone cannot register", async ({
  page,
}) => {
  const state = await setup(page);
  state.paid = true;
  state.payments = true;
  await page.goto(detail);
  await expect(
    page.getByRole("button", { name: "Register", exact: true }),
  ).toHaveCount(0);
  await click(page, "Review test payment · ₹499");
  expect(state.writes).toEqual([]);
  await click(page, "Go back");
  await click(page, "Review test payment · ₹499");
  await page.route("https://rzp.io/i/fixture",route=>route.fulfill({body:"Hosted checkout"}));
  await page.getByLabel("Mobile number", {exact:true}).fill("9876543210");
  await click(page, "Confirm test payment · ₹499");
  await expect(page).toHaveURL("https://rzp.io/i/fixture");
  expect(state.writes).toEqual(["start"]);
  await page.goto(detail);
  await expect(page.getByText("Resume test checkout")).toBeVisible();
  state.fail = true;
  await click(page, "Check payment status");
  await expect(page.getByText(/Couldn’t confirm/)).toBeVisible();
  await expect(page.getByText("Registered", { exact: true })).toHaveCount(0);
  state.fail = false;
  await click(page, "Check payment status");
  await expect(page.getByText(/Test payment verified/)).toBeVisible();
  expect(state.writes).toEqual(["start", "check", "check"]);
});
test("disabled checkout fails closed and rejects lookalike checkout origins", async ({
  page,
}) => {
  const state = await setup(page);
  state.paid = true;
  await page.goto(detail);
  await expect(page.getByText(/New test payments are paused/)).toBeVisible();
  await expect(page.getByText("Register", { exact: true })).toHaveCount(0);
  state.payments = true;
  state.unsafe = true;
  await page.reload();
  await click(page, "Review test payment · ₹499");
  await page.getByLabel("Mobile number", {exact:true}).fill("9876543210");
  await click(page, "Confirm test payment · ₹499");
  await expect(page.getByText(/Couldn’t confirm/)).toBeVisible();
  await expect(page.getByText(/Open Razorpay/)).toHaveCount(0);
});
test("only the enabled hosting capability exposes fee entry", async ({
  page,
}) => {
  const state = await setup(page, "instructor");
  state.payments = true;
  await page.goto("/workshops");
  await click(page, "Host a workshop");
  await expect(page.getByLabel("Workshop title")).toBeVisible();
  await expect(page.getByLabel(/Fee per person/)).toHaveCount(0);
  state.paidHosting = true;
  await page.goto("/workshops");
  await click(page, "Host a workshop");
  await expect(page.getByLabel(/Fee per person/)).toBeVisible();
  await expect(page.getByText(/No real money will be collected/)).toBeVisible();
});
test("host refund requires confirmation and remains possible with checkout paused", async ({
  page,
}) => {
  const state = await setup(page, "instructor");
  state.paid = true;
  state.payState = "paid";
  await page.goto(detail);
  await click(page, "Refund · Member · pay_example");
  await click(page, "Go back");
  expect(state.writes).toEqual([]);
  await click(page, "Refund · Member · pay_example");
  await click(page, "Confirm test refund");
  await expect(page.getByText(/Test refund processed/)).toBeVisible();
  expect(state.writes).toEqual(["refund"]);
});

test("an uncertain refund shows recovery advice and a confirmed retry", async ({
  page,
}) => {
  const state = await setup(page, "instructor");
  state.paid = true;
  state.payState = "paid";
  state.fail = true;
  await page.goto(detail);
  await click(page, "Refund · Member · pay_example");
  await expect(page.getByText(/seat stays registered/)).toBeVisible();
  await click(page, "Confirm test refund");
  await expect(page.getByText(/Refund unconfirmed/)).toBeVisible();
  await expect(page.getByText(/Refund pending confirmation/)).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("refund-retry.png") });
  await expect(page.getByText(/Test refund processed/)).toHaveCount(0);
  state.fail = false;
  await click(page, "Check or retry refund · Member · pay_example");
  expect(state.writes).toEqual(["refund"]);
  await click(page, "Confirm test refund");
  await expect(page.getByText(/Test refund processed/)).toBeVisible();
  expect(state.writes).toEqual(["refund", "refund"]);
});

test("guest invite works with tester-only registration and shares a clean URL", async ({
  page,
}, info) => {
  const state = await setup(page, "", false);
  state.paid = state.publicLink = true;
  const sensitive: string[] = [];
  page.on("request", (r) => {
    if (/\/(payments|roster)/.test(r.url())) sensitive.push(r.url());
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (url: string) => {
        document.body.dataset.shared = url;
      } },
    });
  });
  await page.goto(detail + "?campaign=sample#private");
  await expect(page.getByText("Community Hall")).toBeVisible();
  await expect(page.getByText(/Test · ₹499 per person/)).toBeVisible();
  await expect(page.getByText(/No real money/)).toBeVisible();
  const login = page.getByRole("link", { name: "Sign in to register" });
  await expect(login).toHaveAttribute(
    "href",
    "/login?next=" + encodeURIComponent(detail),
  );
  await expect(
    page.getByRole("navigation", { name: "App navigation" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Sign in", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Copy workshop link" })).toHaveCount(0);
  await click(page, "Share workshop");
  await expect(page.getByText("Link copied", { exact: true })).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute(
    "data-shared",
    new URL(detail, page.url()).href,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: info.outputPath("guest.png"), fullPage: true });
  await login.click();
  await expect(page.getByText("Join the workshop")).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Back to workshop" })).toHaveAttribute("href", detail);
  await expect(page.locator("footer").getByRole("link")).toHaveCount(4);
  expect(sensitive).toEqual([]);
  expect(state.writes).toEqual([]);
});

test("full public workshops stay readable and never prompt for checkout", async ({
  page,
}) => {
  const state = await setup(page, "", false);
  state.full = state.publicLink = state.paid = true;
  await page.goto(detail);
  await expect(page.getByText("Full", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Sign in to register" }),
  ).toHaveCount(0);
  expect(state.writes).toEqual([]);
});

test("hosts cannot advertise restricted links", async ({ page }) => {
  await setup(page, "instructor");
  await page.goto(detail);
  await expect(page.getByText(/Public sharing is off/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Copy workshop link|Share workshop/ }),
  ).toHaveCount(0);
});

test("private pass and calendar appear only for an eligible registrant", async ({
  page,
}) => {
  const state = await setup(page);
  state.passEnabled = true;
  const pass = page.getByText("Your workshop pass", { exact: true });
  await page.goto(detail);
  await expect(
    page.getByRole("button", { name: "Register", exact: true }),
  ).toBeVisible();
  await expect(pass).toHaveCount(0);
  state.joined = true;
  await page.reload();
  await expect(pass).toBeVisible();
  await expect(page.getByText(/AB12CD34/)).toBeVisible();
  if (mobile) {
    await expect(
      page.getByRole("button", { name: "Add to calendar" }),
    ).toBeVisible();
  } else {
    await expect(page.getByAltText("Private workshop QR code")).toBeVisible();
    await expect(page.getByRole('link',{name:/Google Calendar/})).toHaveCount(0);
    await page.getByText('Add to calendar',{exact:true}).click();
    const google = new URL(
      (await page
        .getByRole("link", { name: /Google Calendar/ })
        .getAttribute("href"))!,
    );
    expect(google.searchParams.get("dates")).toBe(
      "20350110T113000Z/20350110T130000Z",
    );
    const invite = decodeURIComponent(
      (await page
        .getByRole("link", { name: /Apple Calendar/ })
        .getAttribute("href"))!,
    );
    expect(invite).toContain("LOCATION:Community Hall");
    expect(invite).not.toContain("AB12CD34");
  }
  state.passEnabled = false;
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(
    page.getByText(/Your spot is saved/),
  ).toBeVisible();
  await expect(pass).toHaveCount(0);
  expect(state.writes).toEqual([]);
});

test("public registration does not grant an unlisted instructor hosting controls", async ({ page }) => {
  const state = await setup(page, "instructor");
  state.hosting = false;
  await page.goto("/workshops?create=1");
  await expect(page.getByText("Coming up").first()).toBeVisible();
  await expect(page.getByText("Host a workshop")).toHaveCount(0);
  await expect(page.getByText("Publish workshop")).toHaveCount(0);
  await page.goto(detail);
  await expect(page.getByText("Host a workshop")).toHaveCount(0);
  expect(state.writes).toEqual([]);
});

test("host searches and confirms a single manual arrival", async ({ page }) => {
  const state = await setup(page, "instructor");
  state.tools = true;
  await page.clock.setFixedTime(new Date("2035-01-10T11:00:00Z"));
  await page.goto(detail);
  const search = page.getByLabel("Find a participant");
  await search.fill("missing");
  await expect(page.getByText("No matching participants.")).toBeVisible();
  await search.fill("ash");
  await click(page, "Check in Asha");
  expect(state.writes).toEqual([]);
  await click(page, "Confirm check-in");
  await expect(page.getByText("1 checked in · 0 remaining")).toBeVisible();
  expect(state.writes).toEqual(["check-in"]);
  await expect(page.getByRole("button", { name: "Check in Asha" })).toHaveCount(
    0,
  );
});
test("review a free edit before submitting shared IST and revision", async ({
  page,
}) => {
  const state = await setup(page, "instructor");
  state.tools = true;
  await page.goto(detail);
  await click(page, "Edit workshop");
  await page.getByText(/Song, map & instructor/).click();
  await page.getByLabel("YouTube song link").fill("https://youtu.be/szvt1vD0Uug");
  await page
    .getByLabel("Workshop title", { exact: true })
    .fill("New jazz workshop");
  await click(page, "Review changes");
  expect(state.writes).toEqual([]);
  await click(page, "Save changes");
  await expect(page.getByText(/Workshop updated/)).toBeVisible();
  expect(state.publication).toMatchObject({
    title: "New jazz workshop",
    guide: {songUrl:"https://youtu.be/szvt1vD0Uug"},
    startsAt: "2035-01-10T11:30:00.000Z",
    revision: 0,
  });
  expect(state.publication).not.toHaveProperty("fee");
});
test("a failed check-in never claims an arrival", async ({ page }) => {
  const state = await setup(page, "instructor");
  state.tools = true;
  await page.clock.setFixedTime(new Date("2035-01-10T11:00:00Z"));
  state.fail = true;
  await page.goto(detail);
  await click(page, "Check in Asha");
  await click(page, "Confirm check-in");
  await expect(page.getByText(/Check-in not confirmed/)).toBeVisible();
  await expect(page.getByText("0 checked in · 1 remaining")).toBeVisible();
  expect(state.writes).toEqual(["check-in"]);
});
test("existing host screens hide new actions by default", async ({ page }) => {
  await setup(page, "instructor");
  await page.goto(detail);
  await expect(page.getByText(/asha@example.test/)).toBeVisible();
  for (const name of ["Scan QR pass", "Check in Asha", "Edit workshop"])
    await expect(page.getByRole("button", { name })).toHaveCount(0);
});
test("registration requires a valid OpenBee number without marketing permissions", async ({page})=>{
  const state=await setup(page);
  state.mobileContact=state.tools=true;
  await page.goto(detail);
  await click(page,"Register");
  const input=page.getByLabel("Mobile number",{exact:true});
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  for(const value of ["","123","0123456789"]){
    await input.fill(value);
    await click(page,"Confirm registration");
    await expect(page.getByText(/Enter a 10-digit Indian mobile/)).toBeVisible();
    expect(state.writes).toEqual([]);
  }
  await input.fill("+91 98765 43210");
  await click(page,"Confirm registration");
  await expect(page.getByText(/Registration confirmed/)).toBeVisible();
  expect(state.contact).toEqual({mobile:"+919876543210",futureWhatsapp:false});
});

test("legacy WhatsApp-only capability never implies consent",async({page})=>{
  const state=await setup(page);
  state.tools=true;
  state.mobileContact=false;
  await page.goto(detail);
  await click(page,"Register");
  await click(page,"Confirm registration");
  await expect(page.getByText(/Mobile registration is unavailable/)).toBeVisible();
  expect(state.writes).toEqual([]);
});

test("scanning a real QR image submits only its pass ID once and stops the camera", async ({
  page,
}) => {
  const state = await setup(page, "instructor");
  state.tools = true;
  await page.clock.setFixedTime(new Date("2035-01-10T11:00:00Z"));
  await page.route("**/workshops/" + id + "/check-in", (route) => {
    expect(route.request().postDataJSON()).toEqual({ passId: id });
    state.writes.push("scan");
    state.checked = true;
    return route.fulfill({ json: { name: "Asha", alreadyCheckedIn: false } });
  });
  await page.route("**/pass-fixture.png", (route) =>
    route.fulfill({ path: "tests/workshop-pass.png" }),
  );
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => {
        const image = new window.Image();
        image.src = "/pass-fixture.png";
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 320;
        const ctx = canvas.getContext("2d")!;
        const stream = canvas.captureStream(15);
        const tick = window.setInterval(() => {
          if (!stream.active) {
            window.clearInterval(tick);
            document.body.dataset.camera = "stopped";
            return;
          }
          ctx.drawImage(image, 0, 0);
        }, 75);
        return stream;
      },
    });
  });
  await page.goto(detail);
  await click(page, "Scan QR pass");
  await expect(page.getByText("1 checked in · 0 remaining")).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute("data-camera", "stopped");
  expect(state.writes).toEqual(["scan"]);
});
test("camera denial leaves manual check-in available", async ({ page }) => {
  const state = await setup(page, "instructor");
  state.tools = true;
  await page.clock.setFixedTime(new Date("2035-01-10T11:00:00Z"));
  await page.addInitScript(() =>
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => {
        throw new Error("denied");
      },
    }),
  );
  await page.goto(detail);
  await click(page, "Scan QR pass");
  await expect(page.getByText(/Camera unavailable/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Check in Asha" }),
  ).toBeEnabled();
  expect(state.writes).toEqual([]);
});

test('registration shows pending feedback without claiming success or repeating the write', async ({ page }) => {
  const state = await setup(page);
  let resume!: () => void;
  const blocked = new Promise<void>((resolve) => { resume = resolve; });
  await page.route('**/workshops/' + id, async (route) => {
    if (route.request().method() === 'PATCH') await blocked;
    await route.fallback();
  });
  await page.goto(detail);
  await click(page, 'Register');
  await page.getByLabel("Mobile number", {exact:true}).fill("9876543210");
  await click(page, 'Confirm registration');
  try {
    await expect(page.getByText('Registering…', { exact: true })).toBeVisible();
    await expect(page.getByText(/Registration confirmed/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Confirm registration' })).toHaveCount(0);
  } finally {
    resume();
  }
  await expect(page.getByText(/Registration confirmed/)).toBeVisible();
  expect(state.writes).toEqual(['join']);
});

test('host refresh starts roster in parallel and hides old participant data', async ({ page }) => {
  await setup(page, 'instructor');
  await page.goto(detail);
  const attendee = page.getByText(/asha@/).first();
  await expect(attendee).toBeVisible();
  let resume!: () => void;
  const blocked = new Promise<void>((resolve) => { resume = resolve; });
  let rosterRequests = 0;
  await page.route('**/workshops/' + id, async (route) => {
    await blocked;
    await route.fallback();
  });
  page.on('request', (r) => {
    if (r.url().endsWith('/roster')) rosterRequests++;
  });
  await click(page, 'Refresh roster');
  try {
    await expect(page.getByText('Updating Jazz basics…')).toBeVisible();
    await expect.poll(() => rosterRequests).toBe(1);
    await expect(attendee).toHaveCount(0);
  } finally {
    resume();
  }
  await expect(attendee).toBeVisible();
  expect(rosterRequests).toBe(1);
});

test("an arrival replaces withdrawal and the private QR after refresh", async ({ page }) => {
  const state = await setup(page);
  state.joined = state.passEnabled = true;
  await page.goto(detail);
  await expect(page.getByText("Your workshop pass")).toBeVisible();
  state.checked = true;
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByText("Checked in", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Withdraw" })).toHaveCount(0);
  await expect(page.getByText("Your workshop pass")).toHaveCount(0);
  expect(state.writes).toEqual([]);
});

test("host arrival controls follow the check-in window without a reload", async ({ page }) => {
  const state = await setup(page, "instructor");
  state.tools = true;
  await page.clock.install({ time: new Date("2035-01-10T10:29:00Z") });
  await page.goto(detail);
  await expect(page.getByText(/Check-in opens .*IST/)).toBeVisible();
  const scan = page.getByText("Scan QR pass", { exact: true });
  const manual = page.getByRole("button", { name: "Check in Asha" });
  await expect(scan).toHaveCount(0);
  await expect(manual).toHaveCount(0);
  await page.clock.fastForward(61000);
  await expect(scan).toBeVisible();
  await expect(manual).toBeVisible();
  await page.clock.fastForward(150 * 60000);
  await expect(page.getByText("Check-in has ended.")).toBeVisible();
  await expect(scan).toHaveCount(0);
  await expect(manual).toHaveCount(0);
  expect(state.writes).toEqual([]);
});

test("a workshop in progress is not past and no longer accepts joins", async ({ page }) => {
  await setup(page);
  await page.clock.setFixedTime(new Date("2035-01-10T11:30:00Z"));
  await page.goto(detail);
  await expect(page.getByText("In progress", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Register" })).toHaveCount(0);
});

test('late feature flags unlock registration without fetching details twice', async ({ page }) => {
  await setup(page);
  let resume!: () => void;
  const blocked = new Promise<void>((resolve) => { resume = resolve; });
  let reads = 0;
  page.on('request', (request) => {
    if (request.url().endsWith('/api/v1/workshops/' + id)) reads++;
  });
  await page.route('**/api/v1/features', async (route) => {
    await blocked;
    await route.fallback();
  });
  await page.goto(detail);
  const register = page.getByRole('button', { name: 'Register', exact: true });
  try {
    await expect(page.getByText('Jazz basics', { exact: true }).first()).toBeVisible();
    await expect(register).toHaveCount(0);
  } finally {
    resume();
  }
  await expect(register).toBeVisible();
  expect(reads).toBe(1);
});

test('host previews a workshop and can override shortcuts without publishing', async ({ page }) => {
  const state = await setup(page, 'instructor');
  await page.goto('/workshops');
  await click(page, 'Host a workshop');
  await page.getByLabel('Workshop title').fill('Afro grooves');
  await click(page, 'Dance');
  await expect(page.getByRole('heading', { name: 'Afro grooves' })).toBeVisible();
  await expect(page.getByLabel('Category')).toHaveValue('Dance');
  await page.getByLabel('Category').fill('Freestyle');
  await click(page, '60 min');
  await expect(page.getByLabel('Duration in minutes')).toHaveValue('60');
  await page.getByLabel('Duration in minutes').fill('75');
  await expect(page.getByLabel('Category')).toHaveValue('Freestyle');
  await expect(page.getByLabel('Duration in minutes')).toHaveValue('75');
  expect(state.writes).toEqual([]);
});

test("registration review keeps the venue visible and clears contact on back", async ({page})=>{
  const state=await setup(page);
  state.mobileContact=state.tools=true;
  await page.goto(detail);
  await click(page,"Register");
  await expect(page.getByRole("dialog").getByText("Community Hall")).toBeVisible();
  const input=page.getByLabel("Mobile number",{exact:true});
  await input.fill("9876543210");
  await click(page,"Go back");
  await click(page,"Register");
  await expect(input).toHaveValue("");
  expect(state.writes).toEqual([]);
});

test("on small phones only a confirmed attendee gets the ticket and directions", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const state = await setup(page);
  state.passEnabled = state.tools = true;
  await page.goto(detail);
  const pass = page.getByText("Your workshop pass", { exact: true });
  await expect(pass).toHaveCount(0);
  await click(page, "Register");
  await expect(page.getByText("Confirm your spot")).toBeVisible();
  await expect(pass).toHaveCount(0);
  expect(state.writes).toEqual([]);
  await page.getByLabel("Mobile number", {exact:true}).fill("9876543210");
  await click(page, "Confirm registration");
  await expect(page.getByText(/You’re in!/)).toBeVisible();
  await expect(pass).toBeVisible();
  expect(state.writes).toEqual(["join"]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const directions = new URL(
    (await page
      .getByRole("link", { name: "Get directions", exact: true })
      .getAttribute("href"))!,
  );
  expect(directions.origin).toBe("https://www.google.com");
  expect(directions.searchParams.get("destination")).toBe("Community Hall");
  expect(directions.href).not.toContain("AB12CD34");
});

test("Escape dismisses review without registering or losing the invitation", async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto(detail);
  await click(page, "Register");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Register", exact: true }),
  ).toBeVisible();
  expect(state.writes).toEqual([]);
});

test('a portrait poster keeps the workshop title, host and registration accessible', async ({ page }) => {
  const state = await setup(page);
  state.poster = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 480;
    return canvas.toDataURL('image/jpeg').split(',')[1];
  });
  await page.goto(detail);
  await expect(page.getByRole('img', { name: 'Workshop poster' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Jazz basics' })).toBeVisible();
  await expect(page.getByText('Hosted by', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Register', exact: true })).toBeInViewport();
  expect(state.writes).toEqual([]);
});

test("clipboard denial exposes only the clean public invite on a ticket", async ({ page }) => {
  const state = await setup(page);
  state.joined = state.passEnabled = state.publicLink = true;
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined });
  });
  await page.goto(detail + "?private=example#ticket");
  await expect(page.getByText("Your workshop pass")).toBeVisible();
  await expect(page.getByRole("button", { name: "Refresh pass" })).toHaveCount(0);
  await click(page, "Share workshop");
  await expect(page.getByText(new URL(detail, page.url()).href, { exact: true })).toBeVisible();
  await expect(page.getByRole('button',{name:'Withdraw'})).toHaveCount(0);
  expect(state.writes).toEqual([]);
});

for (const [theme, iso, range, weekday, overnight] of [
  ["light", "2035-01-10T11:30:00Z", "5:00 – 6:30 PM", "Wednesday", false],
  ["dark", "2035-01-10T05:30:00Z", "11:00 AM – 12:30 PM", "Wednesday", false],
  ["light", "2035-01-10T18:00:00Z", "11:30 PM – 1:00 AM", "Wednesday", true],
  ["dark", "2035-01-10T18:30:00Z", "12:00 – 1:30 AM", "Thursday", false],
] as const) {
  test(
    "workshop date tile and IST range " + range + " in " + theme,
    async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.setViewportSize({ width: 320, height: 640 });
      const state = await setup(page);
      state.startsAt = iso;
      state.passEnabled = true;
      await page.goto(detail);
      const time = page.getByText(range + " IST", { exact: true });
      await expect(time).toBeVisible();
      await expect(
        page.getByText(weekday + " · 90 min", { exact: true }),
      ).toBeVisible();
      await expect(page.getByText("Ends next day")).toHaveCount(
        overnight ? 1 : 0,
      );
      await expect(page.getByText(/Jan 2035/)).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await click(page, "Register");
      await expect(page.getByText("Confirm your spot")).toBeVisible();
      await expect(time.last()).toBeVisible();
      await page.getByLabel("Mobile number", {exact:true}).fill("9876543210");
      await click(page, "Confirm registration");
      await expect(
        page.getByText("Your workshop pass", { exact: true }),
      ).toBeVisible();
      await expect(time).toBeVisible();
    },
  );
}

test("workshop list waits for access before showing a restriction", async ({ page }) => {
  await setup(page, "student", false);
  let resume!: () => void;
  const blocked = new Promise<void>(resolve => { resume = resolve; });
  await page.route("**/api/v1/features", async route => {
    await blocked;
    await route.fallback();
  });
  const pending = page.waitForRequest("**/api/v1/features");
  await page.goto("/workshops");
  await pending;
  const unavailable = page.getByText("Workshop discovery is unavailable for this account.");
  try {
    await expect(page.locator("main").getByText("Loading…")).toBeVisible();
    await expect(unavailable).toHaveCount(0);
  } finally {
    resume();
  }
  await expect(unavailable).toBeVisible();
});

test("workshop Google signup brings a named attendee back to review without reserving", async ({
  page,
}) => {
  const state = await setup(page, "");
  state.publicLink = true;
  const user = {
    id: "new-member",
    name: "Asha",
    role: null,
    email: "asha@example.test",
    phone: null,
  };
  await page.route("https://accounts.google.com/gsi/client*", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `window.google={accounts:{id:{initialize(options){window.gsiOptions=options},renderButton(parent){const b=document.createElement('button');b.textContent='Choose test account';b.onclick=()=>window.gsiOptions.callback({credential:'test'});parent.appendChild(b)},cancel(){}}}};`,
    }),
  );
  await page.route("**/auth/google", (route) =>
    route.fulfill({
      json: {
        user,
        accessToken: "test",
        refreshToken: "test",
        isNewUser: true,
      },
    }),
  );
  await page.route("**/users/new-member", (route) => {
    expect(route.request().postDataJSON()).toEqual({
      name: "Asha",
      role: "student",
    });
    return route.fulfill({ json: { ...user, role: "student" } });
  });
  await page.goto(detail);
  if (!mobile)
    await page.getByRole("link", { name: "Sign in to register" }).click();
  await expect(page.getByText("Jazz basics").first()).toBeVisible();
  await click(page, "Choose test account");
  await expect(
    page.getByRole("button", { name: "Confirm registration" }),
  ).toBeVisible();
  await click(page, "Go back");
  expect(state.writes).toEqual([]);
});

test("attendee can recover the pass and remove contact without dropping the seat", async ({
  page,
}) => {
  const state = await setup(page);
  state.passEnabled = state.joined = state.recovery = true;
  await page.goto(detail);
  await expect(page.getByText("Save QR offline")).toBeVisible();
  await expect(page.getByText(/Confirmation and QR pass sent to/)).toBeVisible();
  await expect(page.getByRole('button',{name:/Withdraw|Resend pass/})).toHaveCount(0);
  await expect(page.getByText(/Water bottle/)).toHaveCount(0);
  await page.getByText("Contact preferences", { exact: true }).click();
  await click(page, "Remove number");
  await expect(page.getByText(/Contact removed/)).toBeVisible();
  expect(state.writes).toEqual(['remove']);
  expect(state.joined).toBe(true);
});
test("home spotlights the next workshop and links to preparation notes", async ({
  page,
}) => {
  const state = await setup(page);
  test.skip(process.env.NEXT_PUBLIC_FULL_CATALOG !== "true", "Catalog build only");
  state.recovery = true;
  await page.route("**/studios?*", (route) =>
    route.fulfill({ json: { data: [], total: 0 } }),
  );
  await page.goto(mobile ? "/" : "/studios");
  await page
    .getByText(/View workshop/)
    .first()
    .click();
  await expect(page.getByText(/Water bottle/)).toBeVisible();
  await expect(page.getByText(/View venue on map/)).toHaveCount(0);
  await expect(page.getByRole('link',{name:'Community Hall'})).toBeVisible();
  expect(state.writes).toEqual([]);
});

test("public workshop header shares only the invitation and the venue opens maps",async({page})=>{
 const state=await setup(page,""); state.publicLink=state.recovery=true;
 await page.goto(detail);
 await expect(page.locator("header.site-header").getByRole("button",{name:"Share workshop"})).toBeVisible();
 await expect(page.getByRole("link",{name:"Sign in",exact:true})).toHaveCount(0);
 await expect(page.getByRole("link",{name:"Community Hall"})).toHaveAttribute("href",/destination=Community%20Hall/);
 await expect(page.getByText("Meet your instructor")).toHaveCount(1);
});
test("directory opens invitation and Schedule returns the attendee to their pass", async ({
  page,
}) => {
  const state = await setup(page);
  state.passEnabled = state.publicLink = true;
  await page.goto("/workshops");
  await page
    .getByRole("link", { name: /Jazz basics/ })
    .first()
    .click();
  await expect(page.getByRole("button", { name: "Register", exact: true })).toBeVisible();
  state.joined = true;
  await page.goto("/dashboard/bookings");
  await page.getByRole("link", { name: /Jazz basics/ }).click();
  await expect(page.getByText("Your workshop pass")).toBeVisible();
  await expect(page.getByRole("button", { name: "Share workshop" })).toHaveCount(1);
});

test("host insights and duplication never copy registrations or publish automatically", async ({
  page,
}) => {
  const state = await setup(page, "instructor");
  state.tools = true;
  state.insights = true;
  await page.goto(detail);
  await page.getByText("Insights & feedback", { exact: true }).click();
  await expect(page.getByText("25%", { exact: true })).toBeVisible();
  await expect(page.getByText("Loved the warmup")).toBeVisible();
  await click(page, "Workshop details");
  await expect(page.getByText("About the workshop", { exact: true })).toBeVisible();
  await click(page, "Back to roster");
  await click(page, "Duplicate workshop");
  await expect(page.getByLabel("Workshop title", { exact: true })).toHaveValue("Jazz basics");
  await expect(page.getByText(/No registrations are copied/)).toBeVisible();
  expect(state.writes).toEqual([]);
});

test("host can back out of releasing a seat and must confirm removal", async ({ page }) => {
  const state = await setup(page, "instructor");
  state.tools = true;
  state.insights = true;
  await page.goto(detail);
  await click(page, "Only those not checked in");
  await click(page, "Remove participant");
  await click(page, "Keep registration");
  expect(state.writes).toEqual([]);
  await click(page, "Remove participant");
  await click(page, "Confirm removal");
  await expect(page.getByText(/old pass is no longer valid/)).toBeVisible();
  expect(state.writes).toEqual(["release"]);
});

test("private feedback requires a rating and recovers from a failed send", async ({ page }) => {
  const state = await setup(page);
  state.joined = true;
  state.checked = true;
  state.feedback = true;
  state.startsAt = "2024-01-10T11:30:00Z";
  state.fail = true;
  await page.goto(detail);
  await expect(page.getByRole("button", { name: "Send feedback" })).toBeDisabled();
  await click(page, "4 out of 5");
  await page.getByPlaceholder(/Optional · up to/).fill("Great class");
  await click(page, "Send feedback");
  await expect(page.getByText(/Couldn’t confirm feedback/)).toBeVisible();
  state.fail = false;
  await click(page, "Send feedback");
  await expect(page.getByText(/Thanks for sharing/)).toBeVisible();
  await expect(page.getByText("Insights & feedback")).toHaveCount(0);
});

test("visit attribution survives registration without leaking contact information", async ({
  page,
}) => {
  const state = await setup(page);
  state.track = true;
  await page.goto(detail + (mobile ? "&" : "?") + "utm_source=whatsapp");
  await expect.poll(() => state.visitor).toMatch(/^[0-9a-f]{32}$/);
  await click(page, "Register");
  await page.getByLabel("Mobile number", {exact:true}).fill("9876543210");
  await click(page, "Confirm registration");
  await expect(page.getByText(/Registration confirmed/)).toBeVisible();
  expect(state.conversion).toBe(state.visitor);
});

test("feedback board opens on request, retries failures, refreshes in place and stops on Done", async ({
  page,
}) => {
  const state = await setup(page, "instructor");
  state.insights = true;
  state.tools = true;
  state.checked = true;
  state.board = true;
  state.fail = true;
  await page.goto(detail);
  await click(page, "Request feedback");
  await expect(page.getByText(/Couldn’t load the QR/)).toBeVisible();
  state.fail = false;
  await click(page, "Request feedback");
  await expect(page.getByText("0 of 1 responses")).toBeVisible();
  await expect(page.getByText("How was today’s workshop?")).toBeVisible();
  await expect.poll(() => state.polls).toBeGreaterThan(0);
  state.replies = 1;
  await expect(page.getByText("1 of 1 responses")).toBeVisible({
    timeout: 9500,
  });
  await click(page, "Done");
  await expect(page.getByText("How was today’s workshop?")).toHaveCount(0);
  const polls = state.polls;
  await page.clock.install();
  await page.clock.fastForward(11000);
  expect(state.polls).toBe(polls);
  expect(state.writes).toEqual(["request", "request"]);
});
test("feedback link shows eligibility and never starts registration", async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto(detail + (mobile ? "&" : "?") + "feedback=1");
  await expect(page.getByText(/Only checked-in participants/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Register" })).toHaveCount(0);
  state.checked = true;
  state.joined = true;
  state.feedback = true;
  await click(page, "Check again");
  await expect(
    page.getByRole("button", { name: "Send feedback" }),
  ).toBeVisible();
  expect(state.writes).toEqual([]);
});

test("feedback scan returns from Google to rating without a registration prompt", async ({
  page,
}) => {
  const state = await setup(page, "");
  state.joined = true;
  state.checked = true;
  state.feedback = true;
  state.startsAt = "2024-01-11T12:00:00Z";
  const user = {
    id: "student",
    name: "Asha",
    role: "student",
    email: "asha@example.test",
    phone: null,
  };
  await page.route("https://accounts.google.com/gsi/client*", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `window.google={accounts:{id:{initialize(options){window.gsiOptions=options},renderButton(parent){const b=document.createElement('button');b.textContent='Choose test account';b.onclick=()=>window.gsiOptions.callback({credential:'test'});parent.appendChild(b)},cancel(){}}}};`,
    }),
  );
  await page.route("**/auth/google", (route) =>
    route.fulfill({
      json: {
        user,
        accessToken: "test",
        refreshToken: "test",
        isNewUser: false,
      },
    }),
  );

  await page.goto(detail + "?feedback=1");
  await expect(page.getByRole("link", { name: "Back to workshop" })).toHaveAttribute("href", detail);
  await expect(page.getByText("Join the workshop")).toHaveCount(0);
  await expect(
    page.getByText(/Sign in with the account you used to check in/),
  ).toBeVisible();
  await click(page, "Choose test account");
  await expect(
    page.getByRole("button", { name: "Send feedback" }),
  ).toBeVisible();
  await expect(page.getByText("Confirm your spot")).toHaveCount(0);
  expect(state.writes).toEqual([]);
});

test("workshop sign-in keeps the Google button aligned on narrow phones and resize", async ({ page }) => {
  const state = await setup(page, "");
  state.publicLink = true;
  await page.route("https://accounts.google.com/gsi/client*", (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `window.google={accounts:{id:{initialize(){},renderButton(parent,{width}){
        const button=document.createElement('button');
        button.textContent='Continue with Google';
        button.style.width=width+'px';
        parent.replaceChildren(button);
      },cancel(){}}}};`,
    }),
  );
  await page.goto("/login?next=" + encodeURIComponent(detail));
  const summary = page.locator("time").locator("../..");
  const google = page.getByRole("button", {name: "Continue with Google"});
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({width, height: 760});
    await expect(summary).toContainText("Jazz basics");
    await expect.poll(async () => {
      const card = await summary.boundingBox();
      const button = await google.boundingBox();
      return !!card && !!button && Math.abs(card.width - button.width) <= 1 &&
        button.y >= card.y + card.height + 16 && button.x >= 0 && button.x + button.width <= width;
    }).toBe(true);
  }
  await page.getByRole("link", {name: "Back to workshop"}).click();
  await expect(page).toHaveURL(detail);
  expect(state.writes).toEqual([]);
});

async function widget(page:Page){
  await page.route('https://checkout.razorpay.com/v1/checkout.js',route=>route.fulfill({contentType:'application/javascript',body:`
    window.Razorpay = class {
      constructor(options){this.options=options}
      open(){
        const o=this.options;
        const modal=document.createElement('aside');
        modal.textContent=[o.key,o.order_id,o.amount,o.currency,o.prefill?.contact||'no phone'].join(' ');
        for(const [text,callback] of [['Dismiss widget',o.modal.ondismiss],['Finish widget',()=>o.handler({razorpay_order_id:o.order_id,razorpay_payment_id:'pay_checkout',razorpay_signature:'a'.repeat(64)})]]){
          const b=document.createElement('button'); b.textContent=text;
          b.onclick=()=>{modal.remove();callback()};modal.append(b);
        }
        modal.style='position:fixed;top:0;background:white;color:black;z-index:999999';
        document.body.append(modal);
      }
    }
  `}));
}
for(const choice of ['resume','phone'] as const){
  test('live checkout requires contact and keeps it out of Razorpay · '+choice, async({page})=>{
    const state=await setup(page);
    await widget(page);
    state.live=state.paid=state.payments=state.mobileContact=state.tools=true;
    await page.goto(detail);
    await expect(page.getByText(/No real money/)).toHaveCount(0);
    await click(page,'Register');
    await expect(page.getByText(/WhatsApp|prefill|spot is held|through Razorpay/i)).toHaveCount(0);
    const phone=page.getByLabel("Mobile number",{exact:true});
    for (const value of ["", "123"]) {
      await phone.fill(value);
      await click(page,"Pay ₹499");
      await expect(page.getByText(/Enter a 10-digit Indian mobile/)).toBeVisible();
    }
    await phone.fill("98765 43210");
    expect(state.writes).toEqual([]);
    await click(page,'Pay ₹499');
    await expect(page.getByText('rzp_live_fixture order_checkout 49900 INR no phone')).toBeVisible();
    await expect(page.getByText('Open Razorpay checkout')).toHaveCount(0);
    expect(state.contact).toEqual({mobile:'+919876543210',futureWhatsapp:false});
    expect(state.writes).toEqual(['start']);
    if(choice==='resume'){
      await click(page,'Dismiss widget');
      await expect(page.getByText(/Checkout closed. If you paid/)).toBeVisible();
      await click(page,'Resume checkout');
      await expect(phone).toHaveCount(0);
      await click(page,'Pay ₹499');
    }
    await click(page,'Finish widget');
    await expect(page.getByText('Payment verified · ₹499')).toBeVisible();
    await expect(page.getByRole('img',{name:'Private workshop QR code'})).toBeVisible();
    await expect(page.getByText(/Workshop fee/)).toHaveCount(0);
    expect(state.writes.at(-1)).toBe('verify');
  });
}

test('unverified callback never grants access and can be reconciled without repaying', async({page})=>{
  const s=await setup(page);
  await widget(page);
  s.paid=s.payments=s.live=s.fail=true;
  await page.goto(detail);
  await click(page,'Register');
  await page.getByLabel('Mobile number',{exact:true}).fill('9876543210');
  await click(page,'Pay ₹499');
  await click(page,'Finish widget');
  await expect(page.getByText(/Couldn’t confirm/)).toBeVisible();
  await expect(page.getByText(/Your workshop pass/)).toHaveCount(0);
  s.fail=false;
  await click(page,'Check payment status');
  await expect(page.getByText(/Payment verified/)).toBeVisible();
  expect(s.writes).toEqual(['start','verify','check']);
});

test('closed invitations retain a sign-in route for existing pass holders',async({page})=>{
  const s=await setup(page,'',false);
  s.paid=s.live=s.publicLink=true;
  s.open=false;
  await page.goto(detail);
  await expect(page.getByRole('link',{name:'Sign in to view your pass'})).toHaveAttribute('href','/login?next='+encodeURIComponent(detail));
  await expect(page.getByText('Sign in to register')).toHaveCount(0);
});

test('the upcoming workshop is above historical registrations in Schedule',async({page})=>{
  const s=await setup(page);
  s.includePast=s.joined=true;
  await page.goto('/dashboard/bookings');
  await expect(page.getByText('Old session')).toBeVisible();
  await expect(page.locator('main a[href^="/workshops/"]').first()).toContainText('Jazz basics');
});

test('delayed capture reconciles without asking for a second payment',async({page})=>{
  const s=await setup(page);
  await widget(page);
  s.delayed=s.paid=s.payments=s.live=s.passEnabled=true;
  await page.goto(detail);
  await click(page,'Register');
  await page.getByLabel('Mobile number',{exact:true}).fill('9876543210');
  await click(page,'Pay ₹499');
  await click(page,'Finish widget');
  await expect(page.getByText('Payment verified · ₹499')).toBeVisible();
  expect(s.writes).toEqual(['start','verify','check']);
});

test('blocked SDK leaves a resumable hold and no pass',async({page})=>{
  const s=await setup(page);
  s.paid=s.payments=s.live=true;
  await page.route('https://checkout.razorpay.com/v1/checkout.js',route=>route.abort());
  await page.goto(detail);
  await click(page,'Register');
  await page.getByLabel('Mobile number',{exact:true}).fill('9876543210');
  await click(page,'Pay ₹499');
  await expect(page.getByText(/Razorpay couldn’t open/)).toBeVisible();
  await expect(page.getByRole('button',{name:'Resume checkout',exact:true})).toBeVisible();
  await expect(page.getByText(/Your workshop pass/)).toHaveCount(0);
  expect(s.writes).toEqual(['start']);
});

test("launch navigation keeps students in workshops, schedule and profile",async({page})=>{
  test.skip(process.env.NEXT_PUBLIC_FULL_CATALOG === "true","Workshop build");
  await setup(page);
  const leaks:string[]=[];
  page.on("request",r=>{if(/api\/v1\/(studios|bookings|sessions|classes)/.test(r.url()))leaks.push(r.url())});
  for(const path of ["/","/studios","/studios/Room","/discover","/dashboard/classes","/dashboard/managed","/sessions/foo"]){
    await page.goto(path);
    await expect(page).toHaveURL(/\/workshops$/);
    await expect(page.getByRole("heading",{name:"Workshops",exact:true})).toBeVisible();
    await expect(page.getByText(/workspace|explore studios|cancellations/i)).toHaveCount(0);
  }
  await page.goto("/dashboard/bookings");
  await expect(page.getByText("No workshops yet")).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByText("My profile",{exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Sign out"})).toBeVisible();
  await expect(page.getByRole("navigation",{name:"Workspace navigation"})).toHaveCount(0);
  expect(leaks).toEqual([]);
});

test("closed paid registration does not show self-service refund or an active pass",async({page})=>{
  const s=await setup(page);
  s.paid=s.live=s.payments=true;
  s.payState="refunded";
  await page.goto(detail);
  await expect(page.getByText("Previous registration closed")).toBeVisible();
  await expect(page.getByText(/refund|cancel|withdraw|Your workshop pass/i)).toHaveCount(0);
  expect(s.writes).toEqual([]);
});

test("map and song links stay compact on invitations and registrations", async ({page})=>{
  const state=await setup(page);
  state.publicLink=true;
  state.guide={mapUrl:"https://maps.app.goo.gl/7HmG4we3igPQDk3n9",mapEmbedUrl:"https://www.google.com/maps/embed?pb=!1m18!2sFoxFire",songTitle:"Naa Ready · Leo",songUrl:"https://youtu.be/szvt1vD0Uug"};
  await page.route("https://www.google.com/maps/embed**",r=>r.fulfill({body:"Map"}));
  await page.goto(detail);
  await expect(page.getByText("Community Hall",{exact:true})).toBeVisible();
  await expect(page.getByRole("link",{name:"Community Hall"})).toHaveCount(0);
  await expect(page.getByRole("link",{name:/Naa Ready/})).toHaveAttribute("href",state.guide.songUrl);
  const map=page.locator("iframe[title='Map of Community Hall']");
  await expect(map).toHaveAttribute("src",state.guide.mapEmbedUrl);
  const box=await map.boundingBox();
  expect(box!.width).toBeGreaterThan(box!.height*2);
  state.joined=state.passEnabled=true;
  await page.reload();
  await expect(page.getByRole("link",{name:"Get directions"})).toHaveAttribute("href",state.guide.mapUrl);
  await expect(map).toHaveCount(0);
});
test("untrusted map and song targets never render", async({page})=>{
  const state=await setup(page,"");
  state.publicLink=true;
  state.guide={songUrl:"javascript:alert(1)",mapEmbedUrl:"https://www.google.com.evil.example/maps/embed?pb=!xyz",mapUrl:"https://evil.example/"};
  await page.goto(detail);
  await expect(page.getByRole("link",{name:"Community Hall"})).toHaveAttribute("href",/maps\/dir/);
  await expect(page.getByText("Workshop song")).toHaveCount(0);
  await expect(page.locator("iframe[title^='Map of']")).toHaveCount(0);
});

test("host can preview, replace and remove a photo cover", async ({page})=>{
  const state=await setup(page,"instructor");
  await page.goto("/workshops");
  await click(page,"Host a workshop");
  await page.getByLabel("Workshop title",{exact:true}).fill("2027 Naa Ready");
  const picker=page.getByLabel("Workshop poster (optional)");
  await picker.setInputFiles("tests/workshop-pass.png");
  await expect(page.locator(".workshop-photo img")).toBeVisible();
  await expect(page.locator(".workshop-photo h2")).toHaveText("2027 Naa Ready");
  await picker.setInputFiles({name:"bad.png",mimeType:"image/png",buffer:Buffer.from("invalid")});
  await expect(page.locator("form").getByRole("alert")).toContainText("Try a smaller");
  await expect(page.locator(".workshop-photo img")).toBeVisible();
  await click(page,"Remove photo");
  await expect(page.locator(".workshop-photo")).toHaveCount(0);
  expect(state.writes).toEqual([]);
});
test("photo overlay keeps the style and title on separate single lines",async({page})=>{
  const state=await setup(page,"");
  state.coverExample=state.publicLink=true;
  state.poster=await page.evaluate(()=>document.createElement("canvas").toDataURL("image/jpeg").split(",")[1]);
  await page.goto(detail);
  const cover=page.locator(".workshop-photo");
  await expect(cover.locator("p")).toHaveText("Filmy · Open style");
  await expect(cover.locator("h1")).toHaveText("2027 Naa Ready");
  for (const width of [320,390,1280]) {
    await page.setViewportSize({width,height:800});
    for (const sel of ["p","h1"]) {
      expect(await cover.locator(sel).evaluate(e=>e.clientHeight<=parseFloat(getComputedStyle(e).lineHeight)+1 && e.scrollWidth<=e.clientWidth)).toBe(true);
    }
  }
});
