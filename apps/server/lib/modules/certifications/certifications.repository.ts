import { BaseRepository } from "@lib/db/base.repository";

export class CertificationsRepository extends BaseRepository {
    protected readonly table = "certifications";
    protected readonly publicSelect =
        "id, education_id, name, issuer, issued_date, expires_date, credential_id, credential_url, report_url, summary, sort_order";
    protected readonly adminSelect = "*";
    protected readonly order = [{ column: "sort_order" }, { column: "issued_date", ascending: false }];
    protected override readonly filterColumns = ["issuer", "is_visible"];
}
