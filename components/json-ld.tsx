// components/json-ld.tsx
// Tells Google that "OnyeAkuko" is one specific organisation and website, with a name,
// a logo and a home URL. Render <SiteJsonLd /> once, inside <body> in app/layout.tsx.

const SITE_URL = "https://onyeakuko.online"

export function SiteJsonLd() {
    const data = [
        {
            "@context": "https://schema.org",
            "@type": "Organization",
            "@id": `${SITE_URL}/#organization`,
            name: "OnyeAkuko",
            alternateName: ["Onye Akuko", "Onyeakuko"],
            url: SITE_URL,
            logo: {
                "@type": "ImageObject",
                url: `${SITE_URL}/Group728.png`,
            },
            description:
                "OnyeAkuko is a Nigerian news intelligence digest: curated headlines from across Nigerian media, delivered daily.",
            slogan: "Intelligence unfiltered. Daily.",
            email: "news@onyeakuko.online",
            twitter: {
                card: "summary_large_image",
                title: "OnyeAkụkọ | Breaking News, Nigerian News & Global Updates",
                description: "Get the latest breaking News, Nigerian News, politics, business, and global updates curated by AI. Stay informed with OnyeAkụkọ's credible news aggregator.",
                images: ["/Group728.png"],
                creator: "@_OnyeAkuko",
            },

            // Add every official profile you own, e.g. X, Instagram, Facebook, LinkedIn, YouTube.
            // Google uses these to connect your brand across the web. Leave out any that don't exist.
            sameAs: [] as string[],
        },
        {
            "@context": "https://schema.org",
            "@type": "WebSite",
            "@id": `${SITE_URL}/#website`,
            url: SITE_URL,
            name: "OnyeAkuko",
            alternateName: ["Onye Akuko", "Onyeakuko"],
            inLanguage: "en-NG",
            publisher: { "@id": `${SITE_URL}/#organization` },
        },
    ]

    return (
        <script
            type="application/ld+json"
            // "<" is escaped so the JSON can never close the script tag early.
            dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
        />
    )
}