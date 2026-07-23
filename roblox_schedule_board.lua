--[[
  MIGROS CORPORATION — SCHEDULE BOARD (Roblox side)

  WHERE TO PUT THIS:
  1. In Roblox Studio, open Game Settings -> Security -> turn ON "Allow HTTP Requests".
  2. Create a Script (not LocalScript) inside ServerScriptService.
  3. Paste this whole file in.
  4. Create a Part somewhere in your game named "ScheduleBoard" (any shape),
     and put a SurfaceGui on its front face with a ScrollingFrame inside it
     named "List" — that's what this script fills in. If you're using a
     purchased "Physical Boards" asset instead, read the NOTE at the bottom.
  5. Replace API_URL and API_KEY below with your real values.
]]

local HttpService = game:GetService("HttpService")

local API_URL = "https://YOUR-SITE.vercel.app/api/external/sessions"
local API_KEY = "YOUR_EXTERNAL_API_KEY" -- must match EXTERNAL_API_KEY in Vercel
local REFRESH_SECONDS = 30

local function fetchSessions()
	local ok, result = pcall(function()
		return HttpService:GetAsync(API_URL .. "?key=" .. API_KEY)
	end)
	if not ok then
		warn("ScheduleBoard: request failed - " .. tostring(result))
		return nil
	end
	local decodeOk, data = pcall(function()
		return HttpService:JSONDecode(result)
	end)
	if not decodeOk then
		warn("ScheduleBoard: bad JSON")
		return nil
	end
	return data.sessions
end

local function statusColor(status)
	if status == "in_progress" then return Color3.fromRGB(226, 166, 59) end
	if status == "cancelled" then return Color3.fromRGB(196, 72, 60) end
	if status == "completed" then return Color3.fromRGB(120, 120, 130) end
	return Color3.fromRGB(47, 143, 108) -- scheduled
end

local function buildRow(session, index)
	local row = Instance.new("Frame")
	row.Size = UDim2.new(1, -10, 0, 60)
	row.Position = UDim2.new(0, 5, 0, (index - 1) * 65)
	row.BackgroundColor3 = Color3.fromRGB(25, 30, 45)
	row.BorderSizePixel = 0

	local accent = Instance.new("Frame")
	accent.Size = UDim2.new(0, 4, 1, 0)
	accent.BackgroundColor3 = statusColor(session.status)
	accent.BorderSizePixel = 0
	accent.Parent = row

	local title = Instance.new("TextLabel")
	title.Size = UDim2.new(1, -16, 0, 22)
	title.Position = UDim2.new(0, 12, 0, 4)
	title.BackgroundTransparency = 1
	title.Font = Enum.Font.GothamBold
	title.TextSize = 16
	title.TextColor3 = Color3.new(1, 1, 1)
	title.TextXAlignment = Enum.TextXAlignment.Left
	title.Text = session.title
	title.Parent = row

	local sub = Instance.new("TextLabel")
	sub.Size = UDim2.new(1, -16, 0, 18)
	sub.Position = UDim2.new(0, 12, 0, 26)
	sub.BackgroundTransparency = 1
	sub.Font = Enum.Font.Gotham
	sub.TextSize = 13
	sub.TextColor3 = Color3.fromRGB(180, 185, 200)
	sub.TextXAlignment = Enum.TextXAlignment.Left
	sub.Text = "@" .. session.host .. " · " .. session.capacityText
	sub.Parent = row

	local status = Instance.new("TextLabel")
	status.Size = UDim2.new(0, 100, 0, 18)
	status.Position = UDim2.new(1, -110, 0, 22)
	status.BackgroundTransparency = 1
	status.Font = Enum.Font.GothamBold
	status.TextSize = 12
	status.TextColor3 = statusColor(session.status)
	status.TextXAlignment = Enum.TextXAlignment.Right
	status.Text = string.upper(session.status)
	status.Parent = row

	return row
end

local function refreshBoard()
	local board = workspace:FindFirstChild("ScheduleBoard", true)
	if not board then
		warn("ScheduleBoard: no part named 'ScheduleBoard' found in the workspace.")
		return
	end
	local surfaceGui = board:FindFirstChildOfClass("SurfaceGui")
	if not surfaceGui then
		warn("ScheduleBoard: the ScheduleBoard part has no SurfaceGui.")
		return
	end
	local list = surfaceGui:FindFirstChild("List")
	if not list then
		warn("ScheduleBoard: no ScrollingFrame named 'List' inside the SurfaceGui.")
		return
	end

	for _, child in ipairs(list:GetChildren()) do
		if child:IsA("Frame") then
			child:Destroy()
		end
	end

	local sessions = fetchSessions()
	if not sessions then return end

	for i, session in ipairs(sessions) do
		local row = buildRow(session, i)
		row.Parent = list
	end

	list.CanvasSize = UDim2.new(0, 0, 0, #sessions * 65)
end

refreshBoard()
while true do
	task.wait(REFRESH_SECONDS)
	refreshBoard()
end

--[[
  NOTE — if you're using a purchased "Physical Boards" asset (like the one
  shown in your screenshot) instead of building your own SurfaceGui:
  that asset almost certainly has its own function/API to add or update a
  card (something like BoardModule:AddCard({title=..., status=...})).
  Keep everything above the "refreshBoard" function as-is (it's just fetching
  the data), but replace the body of refreshBoard() with calls into that
  asset's own API instead of building Frames by hand. If you tell me which
  asset it is (or paste its API/documentation), I can adapt this exactly.
]]
