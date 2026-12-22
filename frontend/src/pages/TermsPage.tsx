import { Link } from "react-router-dom";

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <Link to="/" className="mb-6 inline-block text-sm text-mist-500 hover:text-mist-200">← Back to home</Link>
      <h1 className="text-3xl font-bold">Terms of service</h1>
      <div className="mt-6 space-y-4 text-sm leading-6 text-mist-300">
        <p><strong className="text-mist-100">The service.</strong> VoiceSplit AI
        provides audio source-separation tools. AI output is probabilistic —
        separated tracks may contain artifacts, leakage, or errors. You are
        responsible for reviewing outputs before use.</p>
        <p><strong className="text-mist-100">Your content.</strong> You retain
        all rights to audio you upload. You must have the right to process
        any recording you submit — including consent from people whose voices
        are captured where required by law.</p>
        <p><strong className="text-mist-100">Acceptable use.</strong> No
        unlawful content, no attempts to probe or abuse the API, no uploading
        malware. You may only process recordings you own or have licensed —
        VoiceSplit is not a tool for bypassing copyright, and separated stems
        may not be redistributed as the original recording. Rate limits and
        quotas exist to keep the service viable.</p>
        <p><strong className="text-mist-100">Availability.</strong> The service
        is provided "as is" during its foundation stage. Processing depends on
        processing capacity and model availability; we do not guarantee
        specific separation quality for every input.</p>
        <p><strong className="text-mist-100">Liability.</strong> To the maximum
        extent permitted by law, VoiceSplit AI is not liable for indirect or
        consequential damages arising from use of the service.</p>
        <p className="text-mist-500">Draft terms — will be finalized before
        public launch.</p>
      </div>
    </div>
  );
}
