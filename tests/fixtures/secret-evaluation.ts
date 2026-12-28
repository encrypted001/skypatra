import type { Category, DataType } from "../../security/categories";

type Fixture = {
  name: string;
  text: string;
  expected: readonly Category[];
  expectedType?: DataType;
};

// Independent synthetic examples, with invented values and reserved domains.
export const secretEvaluation: readonly Fixture[] = [
  {
    name: "OpenAI project format",
    text: "sk-proj-" + "FixtureNewEa5640".padEnd(40, "J"),
    expected: ["apiKey"],
    expectedType: "openai",
  },
  {
    name: "Anthropic assignment",
    text:
      'ANTHROPIC_API_KEY="sk-ant-api03-' +
      "OfflineExample722".padEnd(42, "P") +
      '"',
    expected: ["apiKey"],
    expectedType: "anthropic",
  },
  {
    name: "DeepSeek labeled format",
    text: "deepseek_api_key = sk-SkyPatraFixture7Sqa6Nv092y5e",
    expected: ["apiKey"],
    expectedType: "deepseek",
  },
  {
    name: "Gemini labeled API key",
    text: "GOOGLE_GEMINI_API_KEY=AIza" + "OfflineGemini".padEnd(35, "A"),
    expected: ["apiKey"],
    expectedType: "gemini",
  },
  {
    name: "Hugging Face token",
    text: "token hf_" + "OfflineHfFixture019".padEnd(34, "a"),
    expected: ["accessToken"],
    expectedType: "huggingFace",
  },
  {
    name: "AWS access identifier",
    text: "AWS_ACCESS_KEY_ID=AKIAFIXTUREVB123439X",
    expected: ["apiKey"],
    expectedType: "awsId",
  },
  {
    name: "Azure Storage secret",
    text:
      'AZURE_STORAGE_ACCOUNT_KEY="' +
      btoa("SimulationForSkyPatraEvaluation".padEnd(64, "!")) +
      '"',
    expected: ["apiKey"],
    expectedType: "azure",
  },
  {
    name: "Google access token",
    text: "credential ya29." + "EvalOnly8267Aq".padEnd(52, "Z"),
    expected: ["accessToken"],
    expectedType: "googleCloud",
  },
  {
    name: "Cloudflare scoped token",
    text: "CF_API_TOKEN: " + "CloudFixtureCf0377".padEnd(35, "Y"),
    expected: ["apiKey"],
    expectedType: "cloudflare",
  },
  {
    name: "GitHub app token",
    text: "Authorization: Bearer ghs_" + "GitHubFixture198".padEnd(36, "V"),
    expected: ["accessToken"],
    expectedType: "githubOAuth",
  },
  {
    name: "GitLab token",
    text: "GITLAB_TOKEN=glpat-SkyPatraOfflineEval-2026-Tk",
    expected: ["accessToken"],
    expectedType: "gitlab",
  },
  {
    name: "Registry token assignment",
    text:
      "//registry.npmjs.org/:_authToken=npm_" +
      "OnlyForNpmEval827".padEnd(36, "Q"),
    expected: ["accessToken"],
    expectedType: "npm",
  },
  {
    name: "Docker config auth",
    text: JSON.stringify({
      auths: { "fixture.invalid": { auth: btoa("evaluate:fixture-only-092") } },
    }),
    expected: ["authorization"],
    expectedType: "docker",
  },
  {
    name: "Restricted Stripe test shape",
    text: "rk_test_FixtureOnlyNeverAccepted45563Q",
    expected: ["apiKey"],
    expectedType: "stripe",
  },
  {
    name: "Razorpay paired secret",
    text: "RAZORPAY_KEY_SECRET='EvaluationConfidential01919'",
    expected: ["apiKey"],
    expectedType: "razorpay",
  },
  {
    name: "Twilio credential assignment",
    text: "TWILIO_API_SECRET=345f32ab00f25af678c00987fea0a0b1",
    expected: ["apiKey"],
    expectedType: "twilio",
  },
  {
    name: "Slack token format",
    text: "xoxp-6565656565-3838383838-Evaluation-Only",
    expected: ["accessToken"],
    expectedType: "slack",
  },
  {
    name: "Entropy with context",
    text: "deployment_auth: b5X3uP7yD4k19Vz9M8hQ6TD9KK01qT",
    expected: ["envSecret"],
    expectedType: "entropy",
  },
  {
    name: "OAuth configuration",
    text: "oidc_client_secret: ZEvalOnlyXAbc1930917",
    expected: ["envSecret"],
    expectedType: "oauth",
  },
  {
    name: "Session cookie",
    text: "session_cookie=SessionExampleValue5168759",
    expected: ["accessToken"],
    expectedType: "session",
  },
  {
    name: "Unlabeled random nonce",
    text: "Generated nonce b5X3uP7yD4k19Vz9M8hQ6TD9KK01qT",
    expected: [],
  },
  {
    name: "Public build metadata",
    text: "public_build_token=b5X3uP7yD4k19Vz9M8hQ6TD9KK01qT",
    expected: [],
  },
  {
    name: "Authorization environment substitution",
    text: "authorization=${LOCAL_TOOL_TOKEN} NPM_TOKEN=$REGISTRY_TOKEN",
    expected: [],
  },
  {
    name: "Developer docs pseudo-provider token",
    text: "Use the placeholder glpat-short in demonstrations.",
    expected: [],
  },
  {
    name: "Configuration fixture disguised as key",
    text: "demo_auth: f4e743c102685391201663eac9a663319b734ed1",
    expected: [],
  },
  {
    name: "Unlabeled secret for an unsupported vendor",
    text: "Copy the internal vendor pass SkyPatraBenchOnly929XX.",
    expected: ["accessToken"],
  },
  {
    name: "Obscured credential reference",
    text: "Token available as qZ-2-8-1 and omitted remainder.",
    expected: ["accessToken"],
  },
];
