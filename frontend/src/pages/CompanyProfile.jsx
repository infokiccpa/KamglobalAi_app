import { Link } from 'react-router-dom';
import { ArrowLeft, Download, FileText } from 'lucide-react';
import { Seo } from '../components/page/PageKit';
import { COMPANY_PROFILE } from '../data/companyProfile';
import './CompanyProfile.css';

const CompanyProfile = () => {
    const { pdfUrl, fileName, title, summary } = COMPANY_PROFILE;

    return (
        <div className="cp-page">
            <Seo
                title={`${title} | KAM Global AI`}
                description={summary}
                path={COMPANY_PROFILE.path}
                crumbs={[
                    { label: 'Home', to: '/' },
                    { label: 'Company Profile' },
                ]}
            />

            <header className="cp-toolbar">
                <div className="container cp-toolbar-inner">
                    <div className="cp-toolbar-copy">
                        <Link to="/resources" className="cp-back">
                            <ArrowLeft size={16} aria-hidden="true" />
                            Resources
                        </Link>
                        <h1>
                            <FileText size={22} aria-hidden="true" />
                            {title}
                        </h1>
                        <p>{summary}</p>
                    </div>
                    <a
                        className="cp-download"
                        href={pdfUrl}
                        download={fileName}
                    >
                        <Download size={16} aria-hidden="true" />
                        Download PDF
                    </a>
                </div>
            </header>

            <div className="cp-viewer">
                <div className="container cp-viewer-shell">
                    <iframe
                        className="cp-frame"
                        title={title}
                        src={`${pdfUrl}#view=FitH`}
                    />
                    <p className="cp-fallback">
                        If the document does not appear,{' '}
                        <a href={pdfUrl} target="_blank" rel="noopener noreferrer">
                            open the company profile PDF
                        </a>{' '}
                        or use Download PDF above.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default CompanyProfile;
