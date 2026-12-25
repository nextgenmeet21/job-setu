import { afterEach, describe, expect, it, vi } from "vitest";
import { Types } from "mongoose";
import * as M from "../../models/index.js";
import { AdminPanelService, CSV_TEMPLATE_HEADER, parseCsvText } from "./admin-panel.service.js";

const chain = (value: unknown) => ({
  select: () => ({ lean: async () => value }),
  lean: async () => value,
});

afterEach(() => vi.restoreAllMocks());

describe("job export and activity", () => {
  it("exports template columns and neutralises formulas", async () => {
    const service = new AdminPanelService();
    vi.spyOn(service, "getHydratedJob").mockResolvedValue({
      slug: "test-job",
      title: "=HYPERLINK(1)",
      organisation_id: new Types.ObjectId().toString(),
      degree_ids: [], specialisation_ids: [], state_ids: [], domicile_state_ids: [],
      job_role_ids: [], certification_ids: [], age_relaxations: [],
      posts: [{ post_name: "IT Officer", vacancies: 2 }],
    } as never);
    vi.spyOn(M.Organisation, "findOne").mockReturnValue(chain({ slug: "gmb" }) as never);

    const { filename, csv } = await service.exportJobCsv(new Types.ObjectId().toString());
    const { headers, rows } = parseCsvText(csv);
    expect(filename).toBe("test-job.csv");
    expect(headers).toEqual(CSV_TEMPLATE_HEADER.split(","));
    expect(rows[0].title).toBe("'=HYPERLINK(1)");
    expect(rows[0].organisation_slug).toBe("gmb");
    expect(rows[0].post_vacancies).toBe("IT Officer:2");
  });

  it("returns 404 for activity of a missing job", async () => {
    vi.spyOn(M.Job, "exists").mockResolvedValue(null as never);
    await expect(
      new AdminPanelService().getJobActivity(new Types.ObjectId().toString()),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});
