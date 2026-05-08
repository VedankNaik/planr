import { Test, TestingModule } from "@nestjs/testing";
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import { FilesService } from "./files.service";
import { AppConfigService } from "../config/app-config.service";

// ── Mock @planr/db ────────────────────────────────────────────────────────────

jest.mock("@planr/db", () => ({
  db: {
    select: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  workspaces: Symbol("workspaces"),
  fileAttachments: Symbol("fileAttachments"),
}));

jest.mock("drizzle-orm", () => ({
  eq: jest.fn(() => ({ type: "eq" })),
  and: jest.fn((...args: unknown[]) => ({ type: "and", args })),
}));

// ── Mock AWS SDK ──────────────────────────────────────────────────────────────

jest.mock("@aws-sdk/client-s3", () => ({
  S3Client: jest.fn().mockImplementation(() => ({
    send: jest.fn().mockResolvedValue({}),
  })),
  PutObjectCommand: jest.fn().mockImplementation((input) => ({ ...input })),
  DeleteObjectCommand: jest.fn().mockImplementation((input) => ({ ...input })),
}));

jest.mock("@aws-sdk/s3-request-presigner", () => ({
  getSignedUrl: jest
    .fn()
    .mockResolvedValue("https://minio.example.com/presigned-url"),
}));

// ── Mock crypto ────────────────────────────────────────────────────────────────

jest.mock("crypto", () => ({
  randomUUID: jest.fn().mockReturnValue("test-uuid-1234"),
}));

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeChain(rows: unknown) {
  const chain: Record<string, jest.Mock> = {};
  const resolve = () => Promise.resolve(rows);
  chain["then"] = jest
    .fn()
    .mockImplementation((onFulfilled: (v: unknown) => unknown) =>
      resolve().then(onFulfilled),
    );
  chain["returning"] = jest.fn().mockResolvedValue(rows);
  chain["values"] = jest.fn().mockReturnValue(chain);
  chain["set"] = jest.fn().mockReturnValue(chain);
  chain["where"] = jest.fn().mockReturnValue(chain);
  chain["limit"] = jest.fn().mockReturnValue(chain);
  chain["from"] = jest.fn().mockReturnValue(chain);
  return chain;
}

// ── Fixtures ──────────────────────────────────────────────────────────────────

const FAKE_WS = { id: "ws-id-1" };

const MOCK_CONFIG = {
  minio: {
    endpoint: "localhost",
    port: 9000,
    accessKey: "minioadmin",
    secretKey: "minioadmin",
    bucket: "planr",
    useSsl: false,
  },
} as unknown as AppConfigService;

function fakeRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "file-1",
    workspaceId: "ws-id-1",
    issueId: "issue-1",
    commentId: null,
    uploadedBy: "user-1",
    filename: "test.png",
    size: 1024,
    mimeType: "image/png",
    storageKey: "ws-id-1/12345-test-uuid-1234-test.png",
    createdAt: new Date("2025-01-01T00:00:00Z"),
    ...overrides,
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("FilesService", () => {
  let service: FilesService;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  let mockDb: (typeof import("@planr/db"))["db"];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FilesService,
        { provide: AppConfigService, useValue: MOCK_CONFIG },
      ],
    }).compile();

    service = module.get(FilesService);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mockDb = require("@planr/db").db;
  });

  afterEach(() => jest.clearAllMocks());

  // ── getPresignedUrl ───────────────────────────────────────────────────────

  describe("getPresignedUrl", () => {
    it("returns presigned URL and attachment record", async () => {
      const row = fakeRow();
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([FAKE_WS]));
      (mockDb.insert as jest.Mock).mockReturnValue({
        values: jest.fn().mockReturnValue({
          returning: jest.fn().mockResolvedValue([row]),
        }),
      });

      const result = await service.getPresignedUrl(
        "my-ws",
        { fileName: "test.png", fileSize: 1024, mimeType: "image/png" },
        "user-1",
      );

      expect(result.uploadUrl).toBe("https://minio.example.com/presigned-url");
      expect(result.attachment.id).toBe("file-1");
      expect(result.attachment.fileName).toBe("test.png");
      expect(result.attachment.fileSize).toBe(1024);
    });

    it("maps DB row fields (filename → fileName, size → fileSize)", async () => {
      const row = fakeRow();
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([FAKE_WS]));
      (mockDb.insert as jest.Mock).mockReturnValue({
        values: jest.fn().mockReturnValue({
          returning: jest.fn().mockResolvedValue([row]),
        }),
      });

      const result = await service.getPresignedUrl(
        "my-ws",
        { fileName: "test.png", fileSize: 1024, mimeType: "image/png" },
        "user-1",
      );

      expect(result.attachment).toMatchObject({
        id: "file-1",
        workspaceId: "ws-id-1",
        issueId: "issue-1",
        commentId: null,
        uploadedBy: "user-1",
        fileName: "test.png",
        fileSize: 1024,
        mimeType: "image/png",
      });
    });

    it("throws BadRequestException for disallowed MIME type", async () => {
      await expect(
        service.getPresignedUrl(
          "my-ws",
          {
            fileName: "evil.exe",
            fileSize: 100,
            mimeType: "application/x-msdownload",
          },
          "user-1",
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("throws BadRequestException when file exceeds 100 MB", async () => {
      await expect(
        service.getPresignedUrl(
          "my-ws",
          {
            fileName: "huge.mp4",
            fileSize: 200 * 1024 * 1024,
            mimeType: "video/mp4",
          },
          "user-1",
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it("throws NotFoundException if workspace not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(
        service.getPresignedUrl(
          "bad-ws",
          { fileName: "test.png", fileSize: 1024, mimeType: "image/png" },
          "user-1",
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it("accepts issueId and commentId if provided", async () => {
      const row = fakeRow({ issueId: "issue-42", commentId: "comment-7" });
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([FAKE_WS]));
      const valuesMock = jest.fn().mockReturnValue({
        returning: jest.fn().mockResolvedValue([row]),
      });
      (mockDb.insert as jest.Mock).mockReturnValue({ values: valuesMock });

      await service.getPresignedUrl(
        "my-ws",
        {
          fileName: "screenshot.png",
          fileSize: 512,
          mimeType: "image/png",
          issueId: "issue-42",
          commentId: "comment-7",
        },
        "user-1",
      );

      expect(valuesMock).toHaveBeenCalledWith(
        expect.objectContaining({
          issueId: "issue-42",
          commentId: "comment-7",
        }),
      );
    });

    it("accepts all allowed image MIME types", async () => {
      const mimeTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];

      for (const mimeType of mimeTypes) {
        const row = fakeRow({ mimeType });
        (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([FAKE_WS]));
        (mockDb.insert as jest.Mock).mockReturnValue({
          values: jest.fn().mockReturnValue({
            returning: jest.fn().mockResolvedValue([row]),
          }),
        });

        await expect(
          service.getPresignedUrl(
            "my-ws",
            { fileName: "file", fileSize: 100, mimeType },
            "user-1",
          ),
        ).resolves.toBeDefined();
      }
    });

    it("accepts PDF documents", async () => {
      const row = fakeRow({ mimeType: "application/pdf" });
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([FAKE_WS]));
      (mockDb.insert as jest.Mock).mockReturnValue({
        values: jest.fn().mockReturnValue({
          returning: jest.fn().mockResolvedValue([row]),
        }),
      });

      await expect(
        service.getPresignedUrl(
          "my-ws",
          { fileName: "doc.pdf", fileSize: 50000, mimeType: "application/pdf" },
          "user-1",
        ),
      ).resolves.toBeDefined();
    });
  });

  // ── delete ────────────────────────────────────────────────────────────────

  describe("delete", () => {
    it("deletes file from S3 and DB for the uploader", async () => {
      const row = fakeRow({ uploadedBy: "user-1" });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([row]));
      (mockDb.delete as jest.Mock).mockReturnValue({
        where: jest.fn().mockResolvedValue(undefined),
      });

      await expect(
        service.delete("my-ws", "file-1", "user-1"),
      ).resolves.toBeUndefined();
    });

    it("throws ForbiddenException if caller is not the uploader", async () => {
      const row = fakeRow({ uploadedBy: "other-user" });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([row]));

      await expect(service.delete("my-ws", "file-1", "user-1")).rejects.toThrow(
        ForbiddenException,
      );
    });

    it("throws NotFoundException if file not found", async () => {
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([]));

      await expect(
        service.delete("my-ws", "non-existent-id", "user-1"),
      ).rejects.toThrow(NotFoundException);
    });

    it("throws NotFoundException if workspace not found", async () => {
      (mockDb.select as jest.Mock).mockReturnValueOnce(makeChain([]));

      await expect(
        service.delete("bad-ws", "file-1", "user-1"),
      ).rejects.toThrow(NotFoundException);
    });

    it("calls S3 DeleteObjectCommand with correct key", async () => {
      const storageKey = "ws-id-1/12345-uuid-test.png";
      const row = fakeRow({ uploadedBy: "user-1", storageKey });
      (mockDb.select as jest.Mock)
        .mockReturnValueOnce(makeChain([FAKE_WS]))
        .mockReturnValueOnce(makeChain([row]));
      (mockDb.delete as jest.Mock).mockReturnValue({
        where: jest.fn().mockResolvedValue(undefined),
      });

      await service.delete("my-ws", "file-1", "user-1");

      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { DeleteObjectCommand } = require("@aws-sdk/client-s3");
      expect(DeleteObjectCommand).toHaveBeenCalledWith(
        expect.objectContaining({ Key: storageKey }),
      );
    });
  });
});
