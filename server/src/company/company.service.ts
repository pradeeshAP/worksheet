import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type { UpdateCompanyDto } from "./dto/update-company.dto";

const SINGLETON_ID = "singleton";

@Injectable()
export class CompanyService {
  constructor(private readonly prisma: PrismaService) {}

  /** Upserts the singleton row on first read so the app never has to special-case "not configured yet". */
  async get() {
    return this.prisma.companySettings.upsert({
      where: { id: SINGLETON_ID },
      update: {},
      create: { id: SINGLETON_ID, name: "ASCENDING SOFTWARES" },
    });
  }

  async update(dto: UpdateCompanyDto) {
    await this.get(); // ensures the row exists before the update
    return this.prisma.companySettings.update({ where: { id: SINGLETON_ID }, data: dto });
  }
}
