import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { usePageMeta } from '@/hooks/usePageMeta';

const EFFECTIVE = '6 December 2026';

function LegalShell({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <article className="container-k max-w-3xl py-36">
      <h1 className="font-display text-4xl font-semibold tracking-[-0.03em] md:text-5xl">{title}</h1>
      <p className="mt-3 text-sm text-mist">Effective {EFFECTIVE}</p>
      <p className="mt-8 text-lg leading-relaxed text-white/80">{intro}</p>
      <div className="mt-12 space-y-10 leading-relaxed text-fog [&_a]:text-ink [&_a]:underline [&_a]:underline-offset-4 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-medium [&_h2]:text-ink [&_li]:mt-2 [&_p+p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
        {children}
      </div>
    </article>
  );
}

export function PrivacyPolicy() {
  usePageMeta({ title: 'Privacy Policy', description: 'How Kurova AI and SkillTwin AI collect, use and protect your data.' });
  return (
    <LegalShell
      title="Privacy Policy"
      intro="This policy explains what data Kurova AI collects when you use this website and SkillTwin AI, why we collect it, who processes it and the choices you have."
    >
      <section>
        <h2>What we collect</h2>
        <ul>
          <li>Account details: your name, e-mail address and password. Passwords are handled by our authentication provider and stored only as secure hashes.</li>
          <li>Career profile: education, skills and proficiency, experience, interests, goals and preferred career paths you enter.</li>
          <li>Résumés you upload and the text extracted from them.</li>
          <li>Content created for you: career assessments, simulations, learning roadmaps, milestone progress and AI assistant conversations.</li>
          <li>Usage records: which AI features you used and when, so we can apply plan limits and show your activity.</li>
          <li>Messages you send through the contact form.</li>
        </ul>
      </section>
      <section>
        <h2>How we use it</h2>
        <p>We use your data to run SkillTwin AI features you request, to generate AI guidance tailored to your profile, to apply usage limits, to keep accounts secure and to reply to your messages. We do not sell personal data and we do not use it for advertising.</p>
      </section>
      <section>
        <h2>AI processing</h2>
        <p>
          When you run an AI feature, the parts of your profile that feature needs (and, for résumé analysis, the résumé text) are sent to OpenAI’s API from our servers to generate a response. Requests are made with response storage turned off. AI outputs are saved to your account so you can return to them. See OpenAI’s API data usage policies for how they handle API data.
        </p>
      </section>
      <section>
        <h2>Service providers</h2>
        <ul>
          <li>Supabase: database, authentication and private file storage.</li>
          <li>OpenAI: generation of AI assessments, roadmaps, assistant replies and résumé analysis.</li>
          <li>Netlify: website hosting and delivery.</li>
        </ul>
      </section>
      <section>
        <h2>Security</h2>
        <p>Data is sent over encrypted connections. Every user-data table is protected by row-level security so an account can only read its own records, and résumé files are kept in private storage that only their owner can access. AI provider keys are kept on our servers and never sent to your browser.</p>
      </section>
      <section>
        <h2>Retention and deletion</h2>
        <p>We keep your data while your account is active. You can delete résumés, conversations and skills from inside SkillTwin AI at any time. To delete your account and all associated data, <Link to="/#contact">contact us</Link> from the e-mail address on the account.</p>
      </section>
      <section>
        <h2>Cookies and local storage</h2>
        <p>We use your browser’s local storage to keep you signed in. We do not use advertising or cross-site tracking cookies.</p>
      </section>
      <section>
        <h2>Your rights</h2>
        <p>You can access and correct your profile in SkillTwin AI, and you can ask us for a copy of your data or for its deletion. Depending on where you live you may have additional rights under local law.</p>
      </section>
      <section>
        <h2>Children</h2>
        <p>SkillTwin AI is not intended for children under 16.</p>
      </section>
      <section>
        <h2>Changes and contact</h2>
        <p>We will update this page when our practices change and revise the effective date above. Questions about privacy can be sent through our <Link to="/#contact">contact form</Link>.</p>
      </section>
    </LegalShell>
  );
}

export function TermsOfService() {
  usePageMeta({ title: 'Terms of Service', description: 'The terms that apply to the Kurova AI website and SkillTwin AI.' });
  return (
    <LegalShell
      title="Terms of Service"
      intro="These terms apply to your use of the Kurova AI website and SkillTwin AI. By creating an account or using the service you agree to them."
    >
      <section>
        <h2>The service</h2>
        <p>SkillTwin AI helps you understand your skills, compare careers and plan your learning. Features and usage limits depend on your plan. Every plan includes every feature. Plans differ in their monthly AI credits, which reset on the 1st of each month and are shown in the app.</p>
      </section>
      <section>
        <h2>Your account</h2>
        <p>Provide accurate information, keep your password private and tell us if you suspect someone else has accessed your account. You are responsible for activity under your account.</p>
      </section>
      <section>
        <h2>AI-generated guidance</h2>
        <p>Assessments, roadmaps, résumé feedback and assistant replies are produced by AI from the information you provide. They can be incomplete or wrong. Treat them as guidance to consider, not as professional, legal or financial advice, and use your own judgment before acting on them.</p>
      </section>
      <section>
        <h2>Your content</h2>
        <p>You keep ownership of the information and files you add. You allow Kurova AI to store and process them only to provide the service to you, including sending them to our AI provider as described in the <Link to="/privacy">Privacy Policy</Link>.</p>
      </section>
      <section>
        <h2>Acceptable use</h2>
        <ul>
          <li>Do not upload content you do not have the right to share.</li>
          <li>Do not attempt to access other users’ data, bypass usage limits or disrupt the service.</li>
          <li>Do not use the service to generate unlawful, harmful or deceptive content.</li>
        </ul>
      </section>
      <section>
        <h2>Paid plans</h2>
        <p>Pro and Premium are subscriptions billed monthly or yearly in Indian rupees through Razorpay. A first paid plan starts with a 7-day free trial with a quarter of the plan’s monthly credits; the first payment is taken when the trial ends unless you cancel before then. Plans renew automatically until cancelled. Cancellation and refunds are covered in the <Link to="/refunds">Cancellation &amp; Refund Policy</Link>.</p>
      </section>
      <section>
        <h2>Availability and changes</h2>
        <p>We work to keep the service available but cannot guarantee it will be uninterrupted. We may change or discontinue features and will update these terms when we do; continued use after an update means you accept the revised terms.</p>
      </section>
      <section>
        <h2>Ending your use</h2>
        <p>You can stop using the service at any time and ask us to delete your account. We may suspend accounts that break these terms.</p>
      </section>
      <section>
        <h2>Liability</h2>
        <p>The service is provided as is. To the extent permitted by law, Kurova AI is not liable for indirect or consequential losses arising from your use of the service or from decisions made using AI-generated guidance.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>Questions about these terms can be sent through our <Link to="/#contact">contact form</Link>.</p>
      </section>
    </LegalShell>
  );
}

export function RefundPolicy() {
  usePageMeta({ title: 'Cancellation & Refund Policy', description: 'How cancelling a SkillTwin AI plan works and when payments are refunded.' });
  return (
    <LegalShell
      title="Cancellation & Refund Policy"
      intro="This policy explains how to cancel a paid SkillTwin AI plan (Pro or Premium) and when a payment can be refunded."
    >
      <section>
        <h2>Free trial</h2>
        <p>Your first paid plan starts with a 7-day free trial, which includes a quarter of the plan’s monthly credits. Razorpay may place a small refundable authorisation on your payment method to confirm it. If you cancel during the trial, you are not charged and your account returns to the Free plan straight away.</p>
      </section>
      <section>
        <h2>Cancelling a plan</h2>
        <p>You can cancel at any time from Plan &amp; billing in the app. After cancelling you keep your plan until the end of the period you have already paid for, then move to the Free plan. You will not be charged again. Your data stays in your account.</p>
      </section>
      <section>
        <h2>Refunds</h2>
        <ul>
          <li>Payments for a billing period that has started are not refunded for partial use, but cancelling stops all future charges.</li>
          <li>If you were charged twice, charged after cancelling, or charged because of an error on our side, contact us within 30 days and we will refund the amount in full.</li>
          <li>Approved refunds go back to the original payment method through Razorpay, usually within 5–7 working days, depending on your bank.</li>
        </ul>
      </section>
      <section>
        <h2>Failed payments</h2>
        <p>If a renewal payment fails, Razorpay retries it. Until it succeeds your account uses the Free plan limits. If it keeps failing the plan ends and nothing further is charged.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>For any billing question or refund request, use our <Link to="/#contact">contact form</Link> and include the payment ID shown on your Plan &amp; billing page.</p>
      </section>
    </LegalShell>
  );
}
