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
local Players = game:GetService("Players")

local API_URL = "https://YOUR-SITE.vercel.app/api/external/sessions"
local API_KEY = "YOUR_EXTERNAL_API_KEY" -- must match EXTERNAL_API_KEY in Vercel
local REFRESH_SECONDS = 30

-- Keep these in sync with TYPE_COLOR in app/page.js on the website - if you
-- change one, change the other so the web board and this in-game board match.
local TYPE_COLOR = {
	training = Color3.fromRGB(217, 83, 155),
	shift = Color3.fromRGB(196, 72, 60),
	event = Color3.fromRGB(47, 143, 108),
	promotional_shift = Color3.fromRGB(185, 130, 42),
}
local TYPE_LABEL = {
	training = "Training",
	shift = "Shift",
	event = "Event",
	promotional_shift = "Promotional Shift",
}

local STATUS_COLOR = {
	scheduled = Color3.fromRGB(60, 90, 150),
	in_progress = Color3.fromRGB(226, 166, 59),
	delayed = Color3.fromRGB(214, 90, 78),
	completed = Color3.fromRGB(130, 135, 145),
	cancelled = Color3.fromRGB(196, 72, 60),
}

local avatarCache = {} -- robloxId -> content id, so repeated refreshes don't refetch

local function getAvatarContent(robloxId)
	if not robloxId then return nil end
	local id = tonumber(robloxId)
	if not id then return nil end
	if avatarCache[id] then return avatarCache[id] end

	local ok, content = pcall(function()
		local c = Players:GetUserThumbnailAsync(
			id,
			Enum.ThumbnailType.HeadShot,
			Enum.ThumbnailSize.Size100x100
		)
		return c
	end)
	if ok and content then
		avatarCache[id] = content
		return content
	end
	return nil
end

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

-- A circular avatar, or a colored initial bubble if the username couldn't be
-- resolved to a real Roblox account.
local function buildAvatar(person, position, size)
	local holder = Instance.new("Frame")
	holder.Size = UDim2.new(0, size, 0, size)
	holder.Position = position
	holder.BackgroundColor3 = Color3.fromRGB(27, 42, 74)
	holder.BorderSizePixel = 0

	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(1, 0)
	corner.Parent = holder

	local content = person and getAvatarContent(person.robloxId)
	if content then
		local img = Instance.new("ImageLabel")
		img.Size = UDim2.new(1, 0, 1, 0)
		img.BackgroundTransparency = 1
		img.Image = content
		img.Parent = holder
		local imgCorner = Instance.new("UICorner")
		imgCorner.CornerRadius = UDim.new(1, 0)
		imgCorner.Parent = img
	else
		local initial = Instance.new("TextLabel")
		initial.Size = UDim2.new(1, 0, 1, 0)
		initial.BackgroundTransparency = 1
		initial.Font = Enum.Font.GothamBold
		initial.TextSize = math.floor(size * 0.5)
		initial.TextColor3 = Color3.new(1, 1, 1)
		initial.Text = (person and person.username) and string.upper(string.sub(person.username, 1, 1)) or "?"
		initial.Parent = holder
	end

	return holder
end

local ROW_HEIGHT = 96
local ROW_GAP = 8

local function buildCard(session, index)
	local card = Instance.new("Frame")
	card.Size = UDim2.new(1, -10, 0, ROW_HEIGHT)
	card.Position = UDim2.new(0, 5, 0, (index - 1) * (ROW_HEIGHT + ROW_GAP))
	card.BackgroundColor3 = Color3.fromRGB(25, 30, 45)
	card.BorderSizePixel = 0

	local cardCorner = Instance.new("UICorner")
	cardCorner.CornerRadius = UDim.new(0, 12)
	cardCorner.Parent = card

	-- Left accent bar, colored by session TYPE (not status).
	local accent = Instance.new("Frame")
	accent.Size = UDim2.new(0, 6, 1, 0)
	accent.BackgroundColor3 = TYPE_COLOR[session.type] or Color3.fromRGB(226, 166, 59)
	accent.BorderSizePixel = 0
	accent.Parent = card
	local accentCorner = Instance.new("UICorner")
	accentCorner.CornerRadius = UDim.new(0, 12)
	accentCorner.Parent = accent

	local typeLabel = Instance.new("TextLabel")
	typeLabel.Size = UDim2.new(0.55, -20, 0, 14)
	typeLabel.Position = UDim2.new(0, 18, 0, 8)
	typeLabel.BackgroundTransparency = 1
	typeLabel.Font = Enum.Font.GothamBold
	typeLabel.TextSize = 11
	typeLabel.TextColor3 = TYPE_COLOR[session.type] or Color3.fromRGB(226, 166, 59)
	typeLabel.TextXAlignment = Enum.TextXAlignment.Left
	typeLabel.Text = string.upper(TYPE_LABEL[session.type] or session.type)
	typeLabel.Parent = card

	local title = Instance.new("TextLabel")
	title.Size = UDim2.new(0.55, -20, 0, 22)
	title.Position = UDim2.new(0, 18, 0, 22)
	title.BackgroundTransparency = 1
	title.Font = Enum.Font.GothamBold
	title.TextSize = 17
	title.TextColor3 = Color3.new(1, 1, 1)
	title.TextXAlignment = Enum.TextXAlignment.Left
	title.TextTruncate = Enum.TextTruncate.AtEnd
	title.Text = session.title
	title.Parent = card

	if session.description and session.description ~= "" then
		local desc = Instance.new("TextLabel")
		desc.Size = UDim2.new(0.55, -20, 0, 26)
		desc.Position = UDim2.new(0, 18, 0, 44)
		desc.BackgroundTransparency = 1
		desc.Font = Enum.Font.Gotham
		desc.TextSize = 12
		desc.TextColor3 = Color3.fromRGB(175, 182, 198)
		desc.TextXAlignment = Enum.TextXAlignment.Left
		desc.TextYAlignment = Enum.TextYAlignment.Top
		desc.TextWrapped = true
		desc.Text = session.description
		desc.Parent = card
	end

	-- Host + co-hosts along the bottom, avatar followed by username.
	local hostAvatar = buildAvatar(session.hostPerson, UDim2.new(0, 18, 1, -32), 24)
	hostAvatar.Parent = card

	local hostLabel = Instance.new("TextLabel")
	hostLabel.Size = UDim2.new(0, 96, 0, 24)
	hostLabel.Position = UDim2.new(0, 47, 1, -32)
	hostLabel.BackgroundTransparency = 1
	hostLabel.Font = Enum.Font.GothamMedium
	hostLabel.TextSize = 12
	hostLabel.TextColor3 = Color3.fromRGB(226, 166, 59)
	hostLabel.TextXAlignment = Enum.TextXAlignment.Left
	hostLabel.TextTruncate = Enum.TextTruncate.AtEnd
	hostLabel.Text = "@" .. tostring(session.host)
	hostLabel.Parent = card

	local coHostX = 150
	if session.coHostPeople then
		for _, person in ipairs(session.coHostPeople) do
			local bubble = buildAvatar(person, UDim2.new(0, coHostX, 1, -31), 22)
			bubble.Parent = card

			local label = Instance.new("TextLabel")
			label.Size = UDim2.new(0, 88, 0, 22)
			label.Position = UDim2.new(0, coHostX + 26, 1, -31)
			label.BackgroundTransparency = 1
			label.Font = Enum.Font.Gotham
			label.TextSize = 11
			label.TextColor3 = Color3.fromRGB(185, 192, 205)
			label.TextXAlignment = Enum.TextXAlignment.Left
			label.TextTruncate = Enum.TextTruncate.AtEnd
			label.Text = "@" .. tostring(person.username)
			label.Parent = card

			coHostX = coHostX + 118
		end
	end

	-- Right side: status pill + signup count.
	local status = Instance.new("TextLabel")
	status.Size = UDim2.new(0, 124, 0, 20)
	status.Position = UDim2.new(1, -140, 0, 12)
	status.BackgroundColor3 = STATUS_COLOR[session.status] or Color3.fromRGB(80, 85, 95)
	status.Font = Enum.Font.GothamBold
	status.TextSize = 11
	status.TextColor3 = Color3.new(1, 1, 1)
	status.Text = string.upper(tostring(session.status))
	status.Parent = card
	local statusCorner = Instance.new("UICorner")
	statusCorner.CornerRadius = UDim.new(1, 0)
	statusCorner.Parent = status

	local capacity = Instance.new("TextLabel")
	capacity.Size = UDim2.new(0, 124, 0, 18)
	capacity.Position = UDim2.new(1, -140, 0, 38)
	capacity.BackgroundTransparency = 1
	capacity.Font = Enum.Font.Gotham
	capacity.TextSize = 12
	capacity.TextColor3 = Color3.fromRGB(175, 182, 198)
	capacity.TextXAlignment = Enum.TextXAlignment.Right
	capacity.Text = tostring(session.capacityText) .. " signed up"
	capacity.Parent = card

	return card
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

	local sessions = fetchSessions()
	if not sessions then return end

	-- Only clear after a successful fetch, so a temporary network blip leaves
	-- the last good board on screen instead of wiping it blank.
	for _, child in ipairs(list:GetChildren()) do
		if child:IsA("Frame") then
			child:Destroy()
		end
	end

	for i, session in ipairs(sessions) do
		local card = buildCard(session, i)
		card.Parent = list
	end

	list.CanvasSize = UDim2.new(0, 0, 0, #sessions * (ROW_HEIGHT + ROW_GAP))
end

refreshBoard()
while true do
	task.wait(REFRESH_SECONDS)
	refreshBoard()
end

--[[
  NOTE — if you're using a purchased "Physical Boards" asset instead of
  building your own SurfaceGui: that asset almost certainly has its own
  function/API to add or update a card. Keep everything above buildCard()
  as-is (that's the fetching + avatar resolution), and replace the bodies of
  buildCard()/refreshBoard() with calls into that asset's own API instead of
  building Frames by hand. If you tell me which asset it is (or paste its
  API/documentation), I can adapt this exactly.
]]
