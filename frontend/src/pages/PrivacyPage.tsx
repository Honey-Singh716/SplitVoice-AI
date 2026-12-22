import { Link } from "react-router-dom";

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <Link to="/" className="mb-6 inline-block text-sm text-mist-500 hover:text-mist-200">← Back to home</Link>
      <h1 className="text-3xl font-bold">Privacy policy</h1>
      <div className="mt-6 space-y-4 text-sm leading-6 text-mist-300">
        <p><strong className="text-mist-100">What we store.</strong> Your account
        email (via Supabase Auth), project metadata, and the audio files you
        choose to upload. Uploaded audio lives in private Supabase Storage
        buckets and is served only through short-lived signed URLs.</p>
        <p><strong className="text-mist-100">Where processing happens.</strong>{" "}
        Separation runs on dedicated backend workers. Your audio is fetched
        from private storage over short-lived signed URLs, processed in
        memory, and only the resulting tracks are written back — raw uploads
        are not used for anything else.</p>
        <p><strong className="text-mist-100">Retention.</strong> Source uploads
        carry a configurable expiry; you can delete assets, jobs and projects
        at any time, which removes the associated storage objects.</p>
        <p><strong className="text-mist-100">What we don't do.</strong> We don't
        sell data, run ads, or use your audio to train models.</p>
        <p><strong className="text-mist-100">Third parties.</strong> Supabase
        (auth, database, storage) and Cloudflare (frontend hosting) process
        data under their own terms. Their regions and policies apply.</p>
        <p className="text-mist-500">This is a draft policy for the foundation
        stage and will be reviewed before public launch.</p>
      </div>
    </div>
  );
}

