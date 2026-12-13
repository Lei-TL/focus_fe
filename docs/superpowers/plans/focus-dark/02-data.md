# Dữ liệu công việc, phiên và thống kê · Implementation Plan

> **For agentic workers** — Dùng `subagent-driven-development` khi anh giao triển khai. Làm từng mục `- [ ]` và review theo [kế hoạch tổng](../2026-12-13-focus-dark-mode.md).

**Goal** — Cấp dữ liệu đúng chủ sở hữu cho những khung hiện chưa đủ trường, không thay đổi công thức M4.

**Architecture** — BE sở hữu ngày chấm, trạng thái cây, lịch sử và tổng hợp. FE đọc hợp đồng sinh tự động, tách cập nhật ghi chú khỏi kết thúc phiên.

**Tech Stack** — .NET 10, FastEndpoints, EF Core, PostgreSQL, OpenAPI, openapi-typescript, TypeScript, Jest.

**Spec** — [Thiết kế và mã 27 khung](../../../design/FOCUS_DARK_MODE.md).

## Global Constraints

Áp dụng các ràng buộc của [kế hoạch tổng](../2026-12-13-focus-dark-mode.md#global-constraints). Kế hoạch và A, B, C đã được duyệt. Đến 14/12/2026, DM09–14 đã triển khai và qua review trên bản tích hợp. DM13 cung cấp thống kê tuần. DM14 nối hợp đồng và dịch vụ FE. Màn hình thống kê thuộc DM24.

DM09–13 dùng đường dẫn từ Focus_Be. DM14 dùng Focus_Fe. Làm tuần tự khi thay đổi cùng module. Endpoint xác thực chủ sở hữu từ token, kiểm tra đầu vào rồi gọi Application. Truy vấn EF ở Infrastructure. Các lớp mới đăng ký theo quy ước hiện có. Giữ tương thích client cũ và không ghi nội dung riêng tư vào log.

Mỗi thay đổi có schema DB phải kèm cấu hình trong `Sources/Infrastructure/Persistence/Configurations/` đúng module, migration tiến tới trong `Sources/Infrastructure/Migrations/` và `FocusDbContextModelSnapshot.cs`. Thử nâng từ bản cũ trên DB thử nghiệm riêng, kiểm tra dữ liệu cũ và đường khôi phục. Không áp dụng lên DB người dùng trong bước lập kế hoạch.

Sau mỗi task BE, chạy lại test mục tiêu, `dotnet run --project Sources/WebApis -- --export-openapi` theo cấu hình xuất trong `contracts/README.md`, đối chiếu `contracts/openapi.json` rồi chạy `dotnet test Tests/Focus.Tests/Focus.Tests.csproj --filter "FullyQualifiedName~OpenApi|FullyQualifiedName~ArchitectureTests"`. Chỉ nhận khi qua cả hợp đồng, phân tầng và kiểm thử quyền sở hữu. DM14 bàn giao schema cho FE sau khi hợp nhất.

Kết quả kiểm tra nằm trong `Focus_Be/TASKS/DM09_12_REVIEW.md`. Bốn commit backend là `3fd1baa`, `69e746a`, `cc1cc5c`, `b6cf49a`. Bản kiểm tra có phần phân trang cây và lưu tiêu đề đã tồn tại ở máy trước DM09. Để dựng lại từ riêng `b6cf49a` cần kèm `Focus_Be/.codex_tmp/dm09-12/required-local.patch`. DM13 ở commit backend `aacdbcb`, DM14 ở commit frontend `3d1186e`. Đối chiếu `Focus_Be/TASKS/DM13_14_REVIEW.md` để xem bằng chứng và giới hạn. Dựng lại mã nguồn của bản tích hợp từ hai commit này cần cả `be-required-local.patch` và `fe-required-local.patch` trong `Focus_Be/.codex_tmp/dm13-14/`. Chỉ áp bản vá lên bản sao sạch tương ứng.

## Review Focus

Đối chiếu [5 tình huống xuyên suốt](../2026-12-13-focus-dark-mode.md#review-focus) và ca kiểm thử của từng task. Khi giao việc, gửi kèm đúng khung, đầu vào từ task trước và phần mã còn dở.

### DM09 · Thông tin lập trình và tìm kiếm công việc

**Đầu vào** — DM01, mục B · BE · phục vụ 01C, 02A–C, 08B.

**File** — Đổi `Sources/Domain/Entities/WorkItemModule/WorkItem.cs`, `Sources/Application/WorkItemModule/Contracts/{CreateWorkItem,UpdateWorkItem,WorkItemFilter,WorkItemDetail,WorkItemDetailWithLinks}.cs`, `Services/WorkItemApplicationService.cs` và `Abstractions/IWorkItemStore.cs` trong cùng module. Đổi `Sources/Infrastructure/WorkItemModule/Persistence/WorkItemStore.cs`, `Sources/WebApis/Endpoints/WorkItemModule/{Create,Update,List}/`. Test `Tests/Focus.Tests/WorkItem{Create,Update,List,Detail}IntegrationTests.cs`.

**Hợp đồng** — Nhóm `devContext` tùy chọn chứa `projectName` (120), `issueKey` (64), `branchName` (255), `filePath` (512), `nextAction` (500), đều chuỗi nullable với giới hạn ký tự trong ngoặc. `contextVersion` dùng chống ghi đè. `GET /work-items?q=&projectName=` giữ lọc status, type, page, pageSize.

- [x] Thêm `SearchBeforePagingAndOwnerScope`, `LegacyUpdateKeepsContext`. Đặt FOC-125 ở trang hai, người khác có mã giống nhau. Tìm theo tiêu đề hoặc mã phải trả đúng một mục của tài khoản hiện tại.
- [x] Chạy `dotnet test Tests/Focus.Tests/Focus.Tests.csproj --filter "FullyQualifiedName~WorkItem"`. Xác minh đỏ vì thiếu nhóm trường hoặc lọc sau phân trang.
- [x] Thêm migration cho trường tùy chọn, ánh xạ đọc và ghi. Bỏ qua nhóm khi client cũ không gửi, cho xóa giá trị có chủ đích khi gửi nhóm. Kiểm tra phiên bản khi thay ngữ cảnh. Lọc trước khi tính tổng và phân trang, tránh nối chuỗi truy vấn thô.
- [x] Chạy lại suite việc. Kiểm tra chuỗi trắng, vượt giới hạn, tiếng Việt, dấu gạch chéo, phiên bản cũ trả 409, sửa trạng thái không xóa ngữ cảnh. Chạy kiểm tra chung và migration nâng cấp.
- [x] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: store optional development context and search work items` và bàn giao review.

### DM10 · Đồng bộ kết quả chấm và vị trí lá

**Đầu vào** — DM09, mục C · BE · 04B, 05B–C, 06C, 09B–C.

**File** — Đổi `Sources/Domain/Entities/SessionModule/Session.cs`, `Sources/Application/SessionModule/Contracts/{SessionRead,EndSession}.cs`, `Sources/Infrastructure/SessionModule/Persistence/SessionStore.cs`, `Sources/Application/MonthlyTreeModule/Contracts/TreeMonthSnapshot.cs`, `Sources/Infrastructure/MonthlyTreeModule/MonthlyTreeReader.cs`. Test `Tests/Focus.Tests/{SessionDetailIntegrationTests,ScoringSnapshotIntegrationTests,MonthlyTreeIntegrationTests}.cs`.

**Hợp đồng** — End và detail trả `scoringLocalDate`, `treeStatus`, `placement`, `taskTypeAtScoring`, `workItemTitleAtScoring`, `projectNameAtScoring` và `dailyCapApplied`. Dùng cùng nghĩa với TreeSession, ngày và dấu chạm trần có thể chưa biết. TreeSession thêm `serverStartTime` để tránh một truy vấn mỗi lá.

- [x] Viết `EndDetailTreeAgree`, `ReopeningKeepsOldPlacement` và `CapRequiresEvidence`. Ca phiên hợp lệ còn 0 giây do trần, 0 giây khi hủy, chưa chấm, qua nửa đêm cuối tháng và dự án đổi tên sau chấm.
- [x] Chạy `dotnet test Tests/Focus.Tests/Focus.Tests.csproj --filter "FullyQualifiedName~ScoringSnapshotIntegrationTests|FullyQualifiedName~MonthlyTree|FullyQualifiedName~SessionDetail"`. Xác nhận thiếu ngày, vị trí và dấu trần ở hợp đồng hiện tại.
- [x] Chụp projectName vào cột nullable khi chấm, dùng dữ liệu đã lưu cho tên và loại việc. Dùng chung phép ánh xạ trạng thái cây. Theo công thức M4 hiện tại, trả dấu trần khi đã xác nhận hợp lệ và số giây được tính bị cắt so với hiệu lực. Nếu không xác định được phiên bản hoặc thiếu dữ kiện, trả null. Không thêm cờ vào ScoringFlags và không chấm lại.
- [x] So sánh end tại lúc đóng với detail và tháng cùng thời điểm. Sau đóng việc, detail phản ánh vị trí mới. Thử lại cả `Scoring`, `SessionTimeout`, migration cũ và tổng `growthDelta` không đổi. Không gán dự án hiện tại cho phiên cũ.
- [x] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: expose stored scoring and leaf placement on session reads` và bàn giao review.

### DM11 · Ghi nhanh và bàn giao có thể lưu lại an toàn

**Đầu vào** — DM10, mục B · BE · 03C, 04B, 04C.

**File** — Tạo `Sources/Application/SessionModule/Contracts/SessionNotes.cs`, `Sources/WebApis/Endpoints/SessionModule/Notes/` và `Tests/Focus.Tests/SessionNotesIntegrationTests.cs`. Đổi `Sources/Domain/Entities/SessionModule/Session.cs`, `Sources/Application/SessionModule/{Contracts/SessionRead,Abstractions/ISessionStore,Services/SessionApplicationService}.cs`, `Sources/Infrastructure/SessionModule/Persistence/SessionStore.cs`.

**Hợp đồng** — `PUT /sessions/{id}/notes` nhận `quickNote`, `done`, `nextAction`, `version` và `contextVersion` khi đổi bước. Giới hạn 2000 / 2000 / 500 ký tự. Trả ghi chú và phiên bản mới, đọc lại qua detail. Ghi nhanh chỉ thay quickNote. Lưu bàn giao của phiên hoàn tất gần nhất cập nhật cả nextAction hiện hành của việc trong một giao dịch.

- [x] Thêm `RetryDoesNotDuplicateHandoff`, `OldSessionCannotReplaceNextAction`, `ForeignOwnerRejected`. Kiểm tra PUT trùng nội dung, hai thiết bị và chỉnh việc sau khi mở form.
- [x] Chạy `dotnet test Tests/Focus.Tests/Focus.Tests.csproj --filter "FullyQualifiedName~SessionNotesIntegrationTests"`. Xác nhận không có endpoint lưu chú thích.
- [x] Thêm cột và phiên bản cho ghi chú. Phân biệt bỏ qua trường với chủ động xóa. Chỉ chấp nhận bàn giao khi phiên đã hoàn tất, không cho phiên cũ ghi đè bước hiện tại. Gửi trùng cùng nội dung trả kết quả đã lưu. Dữ liệu đã đổi trả 409 để người dùng chọn, không sửa bảng điểm hoặc gửi lại end.
- [x] Thử lại test và kiểm tra bản nháp ở phiên đang chạy, phiên hủy, ghi chú rỗng, giới hạn, đọc chéo tài khoản và lỗi giữa hai lần ghi. Xác nhận giao dịch không dở dang.
- [x] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: save session notes and handoffs with conflict detection` và bàn giao review.

### DM12 · Nguồn phiên gần nhất và lịch sử phân trang

**Đầu vào** — DM11, mục C · BE · 02A–C, 04C và lối Tất cả phiên của 06A.

**File** — Tạo `Sources/Application/SessionModule/Contracts/SessionHistory.cs`, `Sources/WebApis/Endpoints/SessionModule/List/` và `Tests/Focus.Tests/SessionHistoryIntegrationTests.cs`. Đổi `Sources/Application/SessionModule/{Abstractions/ISessionStore,Services/SessionApplicationService}.cs` và `Sources/Infrastructure/SessionModule/Persistence/SessionStore.cs`.

**Hợp đồng** — `GET /sessions?from=&to=&workItemId=&status=&cursor=&pageSize=` trả `items`, `nextCursor` và `unknownDateCount`. Chỉ phiên đã đóng. Mỗi dòng có ID phiên, việc, giờ, ngày chấm, tiêu đề, trạng thái, số giây và các trường cần cho ghi chú gần nhất. Workspace dùng `status=Completed&pageSize=1`, chi tiết việc thêm workItemId.

- [x] Viết `StableCursorWithTiedEndTimes`, `MonthBoundaryUsesStoredDate`, `LatestCompletedSkipsCancelled`. Hai tài khoản, hai phiên cùng giờ, kỳ 30/11–06/12, một ngày chấm trống.
- [x] Chạy `dotnet test Tests/Focus.Tests/Focus.Tests.csproj --filter "FullyQualifiedName~SessionHistoryIntegrationTests"`. Mong đợi đỏ khi chưa có danh sách.
- [x] Lọc theo chủ sở hữu và khoảng ngày chấm bao gồm hai đầu. Sắp giảm dần theo giờ kết thúc và ID. Cursor gắn với bộ lọc, giới hạn 1–100, mặc định 20. Ngày chưa biết xuất hiện khi xem tất cả, tách số lượng khỏi tổng theo kỳ. Không lẫn `/sessions/current`.
- [x] Duyệt hai trang có thêm phiên mới, không trùng ID. Thử cursor sai bộ lọc, khoảng ngược, lọc việc người khác, không có phiên và truy vấn gần nhất. Kiểm tra số truy vấn không tăng theo số dòng.
- [x] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: add owner-scoped session history and latest lookup` và bàn giao review.

### DM13 · Thống kê tuần theo ngày, loại và dự án

**Đầu vào** — DM12, mục C · BE · 06A, 06B.

**File** — Tạo `Sources/Application/SessionModule/Contracts/WeeklyStats.cs`, `Sources/WebApis/Endpoints/SessionModule/WeeklyStats/` và `Tests/Focus.Tests/WeeklyStatsIntegrationTests.cs`. Mở rộng `Sources/Application/SessionModule/{Abstractions/ISessionStore,Services/SessionApplicationService}.cs` và `Sources/Infrastructure/SessionModule/Persistence/SessionStore.cs`.

**Hợp đồng** — `GET /stats/weekly?weekStart=2026-12-07` nhận thứ Hai, trả `weekStart`, `creditedSeconds`, `days`, `byTaskType`, `byProject`, `partial` và `unknownDateCount`. Mỗi phân bổ dùng giây đã lưu, nhóm thiếu tên ghi Chưa xác định.

- [x] Viết `WeekTotalsAgreeAcrossAllGroups` cho `Assert.Equal(15600, result.CreditedSeconds)`, ngày thứ Bảy 4200 giây, dự án 10800 + 4800. Thêm tuần qua năm, phiên hủy và dữ liệu cũ.
- [x] Chạy `dotnet test Tests/Focus.Tests/Focus.Tests.csproj --filter "FullyQualifiedName~WeeklyStatsIntegrationTests"`. Mong đợi đỏ vì chưa có nguồn tổng hợp tuần.
- [x] Cộng giây đủ điều kiện bằng kiểu đủ rộng trước khi đổi đơn vị. Dùng ngày chấm cố định thứ Hai đến Chủ nhật, loại và dự án tại thời điểm chấm. Đánh dấu phần thiếu, không gộp dữ liệu chưa rõ thành 0 hoặc dùng tên việc hiện tại.
- [x] Chạy lại test và đối chiếu tổng 7 ngày, tổng từng phân bổ, ngày 0 hợp lệ, nhóm chưa xác định và tài khoản trống. Kiểm thử toàn bộ `dotnet test Tests/Focus.Tests/Focus.Tests.csproj` với PostgreSQL thử nghiệm.
- [x] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: aggregate weekly credited time by day activity and project` và bàn giao review.

### DM14 · Đồng bộ OpenAPI và dịch vụ FE

**Đầu vào** — DM09–13 đã review · đầu mối hợp đồng, không sửa giao diện.

**File** — Kiểm tra `scripts/{gen-api,check-api}.mjs`. Sinh `src/core/api/generated/schema.d.ts`. Đổi `src/core/api/{types,work-items,sessions}.ts`, `src/services/{work-items-service,session-service,monthly-tree-service}.ts`. Tạo `src/core/api/stats.ts`, `src/services/session-history-service.ts` và `src/services/session-history-service.test.ts`. Mở rộng test API việc và phiên.

**Hợp đồng** — Đưa ra `listSessionHistory(query) → Promise<SessionHistory>`, `getWeeklyStats(weekStart: string) → Promise<WeeklyStats>`, `saveSessionNotes(id, input) → Promise<SessionNotes>` và bộ lọc mới qua kiểu được sinh. Truyền epoch tài khoản hiện có hoặc hủy phản hồi đã lỗi thời khi đổi người.

- [x] Viết `preservesZeroAndNull`, `dropsLateAccountResponse`, `sendsQueryBeforePage`. Kiểm tra cả 409, lỗi mạng, ngày thiếu, trạng thái lạ, 0 giây và cursor.
- [x] Chạy `.\node_modules\.bin\jest.cmd --runInBand --testPathPatterns="session-history-service|work-items.test|sessions.test|monthly-tree-service"`. Xác nhận đỏ vì chưa có adapter và kiểu mới.
- [x] Xác nhận SHA-256 OpenAPI và xử lý phần generated đang sửa dở trước. Chạy `npm run gen:api` trên đúng nguồn. Bỏ tham chiếu commit lỗi thời, không vá tay file sinh. Dùng wrapper và chuẩn hóa lỗi hiện có. Không đưa mẫu vào service.
- [x] Chạy lại test, `npm run typecheck`, `.\node_modules\.bin\eslint.cmd src`. So hai lần gen cho kết quả như nhau. Chạy `npm run check:api` sau commit trên bản sạch vì lệnh này ghi lại file rồi so với HEAD. Kiểm chứng một request thật mỗi nhóm với BE đã duyệt.
- [x] Hoàn tất kiểm tra chung, commit riêng với thông điệp `feat: connect typed work context session history and weekly reports` và bàn giao review.
